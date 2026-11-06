import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { WaveSliders, AudioTargets, WaveTrack, EnvironmentContext } from "@/types/vibewave";

const DEEPSEEK_API_URL = "https://api.deepseek.com/v1/chat/completions";
const SPOTIFY_API = "https://api.spotify.com/v1";

interface GenerateBody {
  prompt?: string;
  sliders?: WaveSliders;
  contextMode?: boolean;
  envContext?: EnvironmentContext;
  tasteDNA?: any;
  excludedTrackIds?: string[];
  skippedArtists?: string[];
}

interface DeepSeekStep {
  step: number;
  targetFeatures: AudioTargets;
  searchQuery: string;
  artistAndTrack?: string;
  aiReason: string;
}

interface DeepSeekResponse {
  flow: DeepSeekStep[];
}

async function spotifyFetch(accessToken: string, path: string, options?: RequestInit): Promise<any> {
  const response = await fetch(`${SPOTIFY_API}${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    ...options,
  });

  if (!response.ok) {
    throw new Error(`Spotify API ${path}: ${response.status}`);
  }

  return response.json();
}

async function resolveTrackViaSpotify(
  accessToken: string,
  searchQuery: string,
  excludedTrackIds: Set<string>,
  skippedArtists: Set<string>,
  fallbackTracks: WaveTrack[]
): Promise<WaveTrack | null> {
  try {
    const query = encodeURIComponent(searchQuery);
    const response = await fetch(
      `${SPOTIFY_API}/search?type=track&q=${query}&limit=10`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );

    if (!response.ok) {
      // Fallback to user's own tracks when Spotify search fails
      const fallback = fallbackTracks.find((t) => !excludedTrackIds.has(t.id) && !skippedArtists.has(t.artist.split(",")[0].trim()));
      return fallback ?? null;
    }

    const data = await response.json();
    const tracks = data.tracks?.items || [];

    for (const track of tracks) {
      if (excludedTrackIds.has(track.id)) continue;
      if (skippedArtists.has(track.artists?.[0]?.name || "")) continue;

      return {
        id: track.id,
        uri: track.uri,
        name: track.name,
        artist: track.artists?.map((a: any) => a.name).join(", ") || "Unknown Artist",
        albumArt: track.album?.images?.[0]?.url || "",
        durationMs: track.duration_ms,
        curveStep: 0,
        targetFeatures: {
          energy: 0.5,
          valence: 0.5,
          tempo: 120,
          danceability: 0.5,
          acousticness: 0.5,
          instrumentalness: 0,
        },
        aiReason: "",
      };
    }

    // No suitable track found in search; try fallback tracks
    const fallback = fallbackTracks.find((t) => !excludedTrackIds.has(t.id) && !skippedArtists.has(t.artist.split(",")[0].trim()));
    return fallback ?? null;
  } catch {
    const fallback = fallbackTracks.find((t) => !excludedTrackIds.has(t.id) && !skippedArtists.has(t.artist.split(",")[0].trim()));
    return fallback ?? null;
  }
}

export async function POST(request: Request): Promise<Response> {
  const session = await getServerSession(authOptions);

  if (!session?.accessToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const accessToken = session.accessToken as string;
  const body: GenerateBody = await request.json();

  const {
    prompt = "",
    sliders = { energy: 0.5, mood: 0.5, tempo: 0.5, bass: 0.5 },
    contextMode = false,
    envContext,
    tasteDNA,
    excludedTrackIds = [],
    skippedArtists = [],
  } = body;

  const excludedSet = new Set(excludedTrackIds);
  const skippedSet = new Set(skippedArtists);

  // Собираем fallback треки из вкуса пользователя
  const fallbackTracks: WaveTrack[] = [
    ...(tasteDNA?.recentlyPlayed || []).map((t: any) => ({
      ...t,
      uri: t.uri || "",
      targetFeatures: { energy: 0.5, valence: 0.5, tempo: 120, danceability: 0.5, acousticness: 0.5, instrumentalness: 0 },
      curveStep: 0,
      aiReason: "",
      previewUrl: null,
    })),
    ...(tasteDNA?.savedTracksSample || []).map((t: any) => ({
      ...t,
      uri: t.uri || "",
      targetFeatures: { energy: 0.5, valence: 0.5, tempo: 120, danceability: 0.5, acousticness: 0.5, instrumentalness: 0 },
      curveStep: 0,
      aiReason: "",
      previewUrl: null,
    })),
  ];

  // Построение системного промпта для DeepSeek
  const userTopArtists = tasteDNA?.topArtists?.slice(0, 10) || [];
  const userTopGenres = tasteDNA?.topGenres?.slice(0, 10) || [];
  const userTopTracks = (tasteDNA?.topTracksShort || [])
    .slice(0, 10)
    .map((t: { id: string }) => t.id);

  const envContextStr = contextMode && envContext
    ? `
День недели: ${envContext.dayOfWeek}
Время суток: ${envContext.timeOfDay}
Температура: ${envContext.weather.tempC}°C
Погода: ${envContext.weather.condition}
Праздник: ${envContext.holiday ? envContext.holiday : "нет"}
Рекомендуемые ползунки: energy=${envContext.suggestedSliders.energy}, mood=${envContext.suggestedSliders.mood}, tempo=${envContext.suggestedSliders.tempo}, bass=${envContext.suggestedSliders.bass}
`
    : "";

  const systemPrompt = `Ты — ИИ-диджей для приложения VibeWave (техно/электронная музыка).
Твоя задача — построить кривую волны из 5 шагов для пользователя.

ДНК вкуса пользователя:
- Топ артисты: ${userTopArtists.join(", ")}
- Топ жанры: ${userTopGenres.join(", ")}
- Топ треки (ID): ${userTopTracks.join(", ")}

Ползунки пользователя:
- energy: ${sliders.energy}
- mood: ${sliders.mood}
- tempo: ${sliders.tempo}
- bass: ${sliders.bass}

${envContextStr}

Текстовый вайб пользователя: "${prompt}"

Нужно вернуть JSON объект с ключом "flow" — массив из 5 шагов.
Каждый шаг должен содержать:
- step: число 1-5
- targetFeatures: { energy (0-1), valence (0-1), tempo (BPM 60-200), danceability (0-1), acousticness (0-1), instrumentalness (0-1) }
- searchQuery: поисковый запрос для Spotify (артист + трек или жанровый запрос, учитывающий вкус юзера)
- artistAndTrack: опционально конкретный артист и трек
- aiReason: короткая техно-причина выбора на русском

Кривая волны должна плавно меняться от шага к шагу. Учитывай ползунки, время суток, погоду и праздники.
Ответ только JSON, без markdown, без дополнительного текста.`;

  try {
    const deepseekResponse = await fetch(DEEPSEEK_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: "Построй кривую волны из 5 шагов." },
        ],
        temperature: 0.7,
        response_format: { type: "json_object" },
      }),
    });

    if (!deepseekResponse.ok) {
      const errorText = await deepseekResponse.text();
      console.error("DeepSeek error:", errorText);
      return NextResponse.json(
        { error: "DeepSeek API error" },
        { status: deepseekResponse.status }
      );
    }

    const deepseekData: DeepSeekResponse = await deepseekResponse.json();
    const flow = deepseekData.flow || [];

    // Резолвим 5 треков через Spotify API
    const waveTracks: WaveTrack[] = [];

    for (let i = 0; i < flow.length; i++) {
      const step = flow[i];
      let track: WaveTrack | null = null;

      // Пытаемся найти через searchQuery
      if (step.searchQuery) {
        track = await resolveTrackViaSpotify(
          accessToken,
          step.searchQuery,
          excludedSet,
          skippedSet,
          fallbackTracks
        );
      }

      // Если не найдено, пробуем artistAndTrack
      if (!track && step.artistAndTrack) {
        track = await resolveTrackViaSpotify(
          accessToken,
          step.artistAndTrack,
          excludedSet,
          skippedSet,
          fallbackTracks
        );
      }

      // Fallback к трекам пользователя (ищем первый неисключённый)
      if (!track) {
        track =
          fallbackTracks.find(
            (t) =>
              !excludedSet.has(t.id) &&
              !skippedSet.has(t.artist.split(",")[0].trim())
          ) ?? null;
      }

      if (track) {
        track.curveStep = i + 1;
        track.targetFeatures = step.targetFeatures;
        track.aiReason = step.aiReason || "";
        waveTracks.push(track);
      }
    }

    // Если меньше 5 треков, дополняем из fallback
    let fallbackIndex = 0;
    while (waveTracks.length < 5 && fallbackIndex < fallbackTracks.length) {
      const fallback = fallbackTracks[fallbackIndex++];
      if (fallback && !excludedSet.has(fallback.id)) {
        waveTracks.push({
          ...fallback,
          curveStep: waveTracks.length + 1,
          targetFeatures:
            flow[waveTracks.length]?.targetFeatures || {
              energy: 0.5,
              valence: 0.5,
              tempo: 120,
              danceability: 0.5,
              acousticness: 0.5,
              instrumentalness: 0,
            },
          aiReason: flow[waveTracks.length - 1]?.aiReason || "Fallback трек",
        });
      }
    }

    const waveTitle = "NEURAL FLOW // ACTIVE";
    const curveSummary =
      "Адаптивная траектория синхронизирована через DeepSeek 4.1 Flash";

    return NextResponse.json({ queue: waveTracks, waveTitle, curveSummary });
  } catch (error) {
    console.error("Wave generate error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}