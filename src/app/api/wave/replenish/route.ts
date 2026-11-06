import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import OpenAI from "openai";
import {
  EnvironmentContext,
  UserTasteDNA,
  WaveSliders,
  WaveTrack,
} from "@/types/vibewave";

const aiClient = new OpenAI({
  apiKey: process.env.DEEPSEEK_API_KEY || "",
  baseURL: process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com",
});

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.accessToken) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const token = session.accessToken as string;
    const {
      currentQueue = [],
      dismissedTrack,
      reason = "QUEUE_REMOVE",
      sliders,
      prompt = "",
      envContext,
      tasteDNA,
      excludedTrackIds = [],
      skippedArtists = [],
    }: {
      currentQueue: WaveTrack[];
      dismissedTrack?: WaveTrack;
      reason: "SKIP_EARLY" | "QUEUE_REMOVE" | "TRACK_FINISHED" | undefined;
      sliders: WaveSliders;
      prompt: string;
      envContext: EnvironmentContext | null;
      tasteDNA: UserTasteDNA | null;
      excludedTrackIds: string[];
      skippedArtists: string[];
    } = await req.json();

    const targetBpm = Math.round(60 + sliders.tempo * 120);

    const systemPrompt = `Ты — адаптивный ИИ-диджей VibeWave.
В буфере из 5 треков освободился слот. Подбери РОВНО 1 новый трек в конец очереди (5-м шагом), чтобы волна продолжалась бесшовно.
Если причина вызова SKIP_EARLY или QUEUE_REMOVE — пользователь отверг трек "${
      dismissedTrack?.artist || ""
    } - ${
      dismissedTrack?.name || ""
    }". Смести вектор от этого артиста и скорректируй атмосферу, сохраняя привязку к ползункам.

Верни СТРОГИЙ JSON:
{
  "searchQuery": "Artist - Track Name",
  "aiReason": "Короткая причина замены (до 55 символов, на русском)",
  "targetFeatures": {
    "energy": 0.7,
    "valence": 0.6,
    "tempo": ${targetBpm},
    "danceability": 0.7,
    "acousticness": 0.15,
    "instrumentalness": 0.25
  }
}`;

    const completion = await aiClient.chat.completions.create({
      model: process.env.DEEPSEEK_MODEL || "deepseek-chat",
      response_format: { type: "json_object" },
      temperature: 0.8,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: JSON.stringify({
            reason,
            dismissedTrack: dismissedTrack
              ? `${dismissedTrack.artist} - ${dismissedTrack.name}`
              : null,
            remainingQueue: currentQueue.map((t) => `${t.artist} - ${t.name}`),
            sliders,
            prompt,
            weather: envContext?.weather
              ? `${envContext.weather.tempC}°C, ${envContext.weather.condition}`
              : null,
            topArtists: tasteDNA?.topArtists?.slice(0, 8),
          }),
        },
      ],
    });

    const parsed = JSON.parse(
      completion.choices[0]?.message?.content || "{}"
    );
    const searchQuery = parsed.searchQuery || "Kavinsky Nightcall";

    const existingIds = new Set(currentQueue.map((t) => t.id));
    if (dismissedTrack?.id) existingIds.add(dismissedTrack.id);
    excludedTrackIds.forEach((id) => existingIds.add(id));

    const searchRes = await fetch(
      `https://api.spotify.com/v1/search?q=${encodeURIComponent(
        searchQuery
      )}&type=track&limit=6`,
      { headers: { Authorization: `Bearer ${token}` } }
    );

    const searchData = await searchRes.json();
    const candidates: any[] = searchData?.tracks?.items || [];
    const skippedSet = new Set(skippedArtists);
    const chosen =
      candidates.find(
        (c) => !existingIds.has(c.id) && !skippedSet.has(c.artists?.[0]?.name || "")
      ) || candidates[0];

    if (!chosen) {
      return NextResponse.json(
        { error: "No replacement track found" },
        { status: 404 }
      );
    }

    const newTrack: WaveTrack = {
      id: chosen.id,
      uri: chosen.uri,
      name: chosen.name,
      artist: chosen.artists?.map((a: any) => a.name).join(", ") || "Unknown",
      albumArt:
        chosen.album?.images?.[0]?.url ||
        "https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=600&auto=format&fit=crop&q=80",
      durationMs: chosen.duration_ms || 180000,
      previewUrl: chosen.preview_url || null,
      curveStep: currentQueue.length + 1,
      targetFeatures: parsed.targetFeatures || {
        energy: sliders.energy,
        valence: sliders.mood,
        tempo: targetBpm,
        danceability: 0.7,
        acousticness: 0.2,
        instrumentalness: 0.2,
      },
      aiReason: parsed.aiReason || "ADAPTIVE BUFFER REPLENISH",
    };

    return NextResponse.json({ track: newTrack });
  } catch (error: any) {
    console.error("Wave replenish error:", error);
    return NextResponse.json(
      { error: "Replenish failed", details: error?.message },
      { status: 500 }
    );
  }
}