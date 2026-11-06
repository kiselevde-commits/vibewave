import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import {
  WaveSliders,
  EnvironmentContext,
  UserTasteDNA,
  WaveTrack,
  AudioTargets,
} from "@/types/vibewave";

const SPOTIFY_API = "https://api.spotify.com/v1";

async function spotifyFetch(accessToken: string, path: string): Promise<any> {
  const response = await fetch(`${SPOTIFY_API}${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    throw new Error(`Spotify API ${path}: ${response.status}`);
  }

  return response.json();
}

function mapSpotifyTrackToWaveTrack(item: any): WaveTrack {
  const track = item.track || item;
  return {
    id: track.id,
    uri: track.uri,
    name: track.name,
    artist: track.artists?.map((a: any) => a.name).join(", ") || "Unknown Artist",
    albumArt: track.album?.images?.[0]?.url || "",
    durationMs: track.duration_ms,
    curveStep: 0,
    targetFeatures: {
      energy: 0,
      valence: 0,
      tempo: 0,
      danceability: 0,
      acousticness: 0,
      instrumentalness: 0,
    },
    aiReason: "",
    previewUrl: null,
  };
}

function getDayOfWeek(date: Date): string {
  const days = [
    "Воскресенье",
    "Понедельник",
    "Вторник",
    "Среда",
    "Четверг",
    "Пятница",
    "Суббота",
  ];
  return days[date.getDay()];
}

function getTimeOfDay(date: Date): "NIGHT" | "MORNING" | "DAY" | "EVENING" {
  const hour = date.getHours();

  if (hour >= 23 || hour < 5) return "NIGHT";
  if (hour >= 5 && hour < 11) return "MORNING";
  if (hour >= 11 && hour < 18) return "DAY";
  return "EVENING";
}

function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

function isHoliday(date: Date): boolean {
  const month = date.getMonth() + 1; // 1-12
  const day = date.getDate();

  // Новый год: 30 дек - 2 янв
  if ((month === 12 && day >= 30) || (month === 1 && day <= 2)) return true;

  // Рождество: 24-25 дек и 7 янв
  if ((month === 12 && (day === 24 || day === 25)) || (month === 1 && day === 7)) return true;

  // Хэллоуин: 31 окт
  if (month === 10 && day === 31) return true;

  // День влюбленных: 14 фев
  if (month === 2 && day === 14) return true;

  return false;
}

function computeSuggestedSliders(
  timeOfDay: string,
  temperature: number,
  isHoliday: boolean
): WaveSliders {
  const base: WaveSliders = { energy: 0.5, mood: 0.5, tempo: 0.5, bass: 0.5 };

  // Время суток влияет на энергию и темп
  if (timeOfDay === "NIGHT") {
    base.energy = Math.max(base.energy - 0.2, 0.2);
    base.tempo = Math.max(base.tempo - 0.15, 0.2);
    base.mood = Math.min(base.mood + 0.1, 0.9);
  } else if (timeOfDay === "MORNING") {
    base.energy = Math.min(base.energy + 0.1, 0.9);
    base.tempo = Math.min(base.tempo + 0.1, 0.9);
  } else if (timeOfDay === "DAY") {
    base.energy = Math.min(base.energy + 0.2, 1);
    base.tempo = Math.min(base.tempo + 0.1, 0.9);
    base.mood = Math.min(base.mood + 0.1, 0.9);
  } else if (timeOfDay === "EVENING") {
    base.energy = Math.max(base.energy - 0.1, 0.2);
    base.tempo = Math.max(base.tempo - 0.05, 0.2);
    base.bass = Math.min(base.bass + 0.1, 0.9);
  }

  // Погода влияет на настроение и энергию
  if (temperature < 0) {
    base.mood = Math.max(base.mood - 0.1, 0.1);
    base.energy = Math.max(base.energy - 0.05, 0.1);
  } else if (temperature > 25) {
    base.energy = Math.min(base.energy + 0.1, 1);
    base.mood = Math.min(base.mood + 0.1, 1);
  }

  // Праздник повышает энергию и настроение
  if (isHoliday) {
    base.energy = Math.min(base.energy + 0.2, 1);
    base.mood = Math.min(base.mood + 0.2, 1);
    base.bass = Math.min(base.bass + 0.1, 1);
  }

  return base;
}

export async function GET(request: Request): Promise<Response> {
  const session = await getServerSession(authOptions);

  if (!session?.accessToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const accessToken = session.accessToken as string;

  const { searchParams } = new URL(request.url);
  const lat = searchParams.get("lat") || "55.75";
  const lon = searchParams.get("lon") || "37.61";

  try {
    // Параллельные запросы к Spotify API и погоде
    const results = await Promise.allSettled([
      spotifyFetch(accessToken, "/me/top/tracks?time_range=short_term&limit=15"),
      spotifyFetch(accessToken, "/me/top/tracks?time_range=medium_term&limit=15"),
      spotifyFetch(accessToken, "/me/top/tracks?time_range=long_term&limit=15"),
      spotifyFetch(accessToken, "/me/top/artists?time_range=medium_term&limit=15"),
      spotifyFetch(accessToken, "/me/player/recently-played?limit=25"),
      spotifyFetch(accessToken, "/me/tracks?limit=20"),
      fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true`
      ),
    ]);

    const [
      topTracksShortTerm,
      topTracksMediumTerm,
      topTracksLongTerm,
      topArtists,
      recentlyPlayed,
      savedTracks,
      weatherResponse,
    ] = results;

    // Извлечение данных или пустые значения при ошибках
    const shortTermTracks =
      topTracksShortTerm.status === "fulfilled"
        ? topTracksShortTerm.value.items
        : [];
    const mediumTermTracks =
      topTracksMediumTerm.status === "fulfilled"
        ? topTracksMediumTerm.value.items
        : [];
    const longTermTracks =
      topTracksLongTerm.status === "fulfilled"
        ? topTracksLongTerm.value.items
        : [];

    const artistsData =
      topArtists.status === "fulfilled" ? topArtists.value.items : [];

    const recentlyPlayedData =
      recentlyPlayed.status === "fulfilled" ? recentlyPlayed.value.items : [];

    const savedTracksData =
      savedTracks.status === "fulfilled" ? savedTracks.value.items : [];

    const weatherData =
      weatherResponse.status === "fulfilled"
        ? await weatherResponse.value.json()
        : null;

    // Извлечение любимых жанров из топ артистов
    const genreCounts: Record<string, number> = {};
    artistsData.forEach((artist: any) => {
      (artist.genres || []).forEach((genre: string) => {
        genreCounts[genre] = (genreCounts[genre] || 0) + 1;
      });
    });

    const topGenresFlat = Object.entries(genreCounts)
      .sort(([, a], [, b]) => b - a)
      .map(([genre]) => genre);

    const allGenres = artistsData.flatMap(
      (artist: any) => artist.genres || []
    );

    const tasteDNA: UserTasteDNA = {
      topArtists: artistsData.map((a: any) => a.name),
      topGenres: Object.entries(genreCounts)
        .sort(([, a], [, b]) => b - a)
        .map(([genre]) => genre),
      topTracksShort: shortTermTracks.map((t: any) => ({
        id: t.id,
        name: t.name,
        artist: t.artists?.map((a: any) => a.name).join(", ") || "Unknown",
      })),
      topTracksLong: longTermTracks.map((t: any) => ({
        id: t.id,
        name: t.name,
        artist: t.artists?.map((a: any) => a.name).join(", ") || "Unknown",
      })),
      recentlyPlayed: recentlyPlayedData.map((item: any) => {
        const t = item.track || item;
        return { id: t.id, name: t.name, artist: t.artists?.map((a: any) => a.name).join(", ") || "Unknown" };
      }),
      savedTracksSample: savedTracksData.map((item: any) => {
        const t = item.track || item;
        return { id: t.id, name: t.name, artist: t.artists?.map((a: any) => a.name).join(", ") || "Unknown" };
      }),
    };

    // Определение контекста окружения
    const now = new Date();
    const dayOfWeek = getDayOfWeek(now);
    const timeOfDay = getTimeOfDay(now);
    const weekend = isWeekend(now);
    const holiday = isHoliday(now) ? getHolidayName(now) : null;

    const currentWeather = weatherData?.current_weather;
    const tempC = currentWeather?.temperature ?? 18;
    const weatherCode = currentWeather?.weathercode ?? 0;
    const weatherCondition = weatherCodeToCondition(weatherCode);

    const suggestedSliders = computeSuggestedSliders(
      timeOfDay,
      tempC,
      holiday !== null
    );

    const envContext: EnvironmentContext = {
      dayOfWeek,
      timeOfDay,
      formattedTime: now.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }),
      isWeekend: weekend,
      holiday,
      weather: { tempC, condition: weatherCondition, code: weatherCode },
      suggestedSliders,
    };

    return NextResponse.json({ envContext, tasteDNA });
  } catch (error) {
    console.error("Context API error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

function getHolidayName(date: Date): string | null {
  const month = date.getMonth() + 1;
  const day = date.getDate();

  if ((month === 12 && day >= 30) || (month === 1 && day <= 2)) return "Новый год";
  if ((month === 12 && day === 24) || (month === 12 && day === 25)) return "Рождество";
  if (month === 1 && day === 7) return "Рождество";
  if (month === 10 && day === 31) return "Хэллоуин";
  if (month === 2 && day === 14) return "День влюбленных";
  return null;
}

function weatherCodeToCondition(code: number): string {
  const map: Record<number, string> = {
    0: "Ясно",
    1: "Преимущественно ясно",
    2: "Переменная облачность",
    3: "Пасмурно",
    45: "Туман",
    48: "Изморозь",
    51: "Лёгкий дождь",
    53: "Умеренный дождь",
    55: "Сильный дождь",
    56: "Лёгкий ледяной дождь",
    57: "Сильный ледяной дождь",
    61: "Небольшой дождь",
    63: "Умеренный дождь",
    65: "Сильный дождь",
    71: "Небольшой снег",
    73: "Умеренный снег",
    75: "Сильный снег",
    80: "Ливень",
    81: "Сильный ливень",
    95: "Гроза",
    96: "Гроза с градом",
  };
  return map[code] || "Облачно";
}