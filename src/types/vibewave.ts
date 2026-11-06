export interface WaveSliders {
  energy: number; // 0.0 - 1.0
  mood: number;   // 0.0 - 1.0 (valence)
  tempo: number;  // 0.0 - 1.0 (normalized BPM: 60 - 180)
  bass: number;   // 0.0 - 1.0
}

export interface AudioTargets {
  energy: number;           // 0.0 - 1.0
  valence: number;          // 0.0 - 1.0
  tempo: number;            // BPM (60 - 180)
  danceability: number;     // 0.0 - 1.0
  acousticness: number;     // 0.0 - 1.0
  instrumentalness: number; // 0.0 - 1.0
}

export interface EnvironmentContext {
  dayOfWeek: string;
  timeOfDay: "NIGHT" | "MORNING" | "DAY" | "EVENING";
  formattedTime: string;
  isWeekend: boolean;
  holiday: string | null;
  weather: {
    tempC: number;
    condition: string;
    code: number;
  };
  suggestedSliders: WaveSliders;
}

export interface UserTasteDNA {
  topArtists: string[];
  topGenres: string[];
  topTracksShort: { id: string; name: string; artist: string }[];
  topTracksLong: { id: string; name: string; artist: string }[];
  recentlyPlayed: { id: string; name: string; artist: string }[];
  savedTracksSample: { id: string; name: string; artist: string }[];
}

export interface WaveTrack {
  id: string;
  uri: string;
  name: string;
  artist: string;
  albumArt: string;
  durationMs: number;
  previewUrl?: string | null;
  curveStep: number;
  targetFeatures: AudioTargets;
  aiReason: string;
}

export interface PlaylistFolder {
  id: string;
  name: string;
  tracksTotal: number;
  owner: string;
}

export interface PlaylistTrackItem {
  id: string;
  uri: string;
  name: string;
  artist: string;
  albumArt: string;
  durationMs: number;
}