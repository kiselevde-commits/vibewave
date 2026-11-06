"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { SkipBack, Play, Pause } from "lucide-react";
import { WaveTrack } from "@/types/vibewave";

interface SpotifyWebPlayerProps {
  currentTrack?: WaveTrack | null;
  onTrackFinished?: () => void;
  onEarlySkip?: (track: WaveTrack) => void;
  onNormalNext?: () => void;
  onPrevious?: () => void;
  onPlayingChange?: (playing: boolean) => void;
  accessToken?: string;
}

function formatTime(ms: number): string {
  const seconds = Math.floor((ms / 1000) % 60);
  const minutes = Math.floor((ms / (1000 * 60)) % 60);
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function SpotifyWebPlayer({
  currentTrack,
  onTrackFinished,
  onEarlySkip,
  onNormalNext,
  onPrevious,
  onPlayingChange,
  accessToken,
}: SpotifyWebPlayerProps) {
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [clientName] = useState<string>("VibeWave Studio");
  const [playing, setPlayingState] = useState<boolean>(false);
  const [volumeLevel, setVolumeLevel] = useState<number>(0.7);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const trackEndedRef = useRef(false);
  const onTrackFinishedRef = useRef(onTrackFinished);

  // Keep the ref current
  useEffect(() => {
    onTrackFinishedRef.current = onTrackFinished;
  }, [onTrackFinished]);

  // Notify parent of playing state changes
  useEffect(() => {
    onPlayingChange?.(playing);
  }, [playing, onPlayingChange]);

  useEffect(() => {
    if (!accessToken || !deviceId || !currentTrack) return;

    const fetchAuthHeaders = (): HeadersInit => ({
      Authorization: `Bearer ${accessToken}`,
    });

    // Play current track
    const playTrack = async (uri: string) => {
      try {
        await fetch(`https://api.spotify.com/v1/me/player/play?device_id=${deviceId}`, {
          method: "PUT",
          headers: {
            ...fetchAuthHeaders(),
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ uris: [uri] }),
        });
        setPlayingState(true);
        trackEndedRef.current = false;
      } catch (e) {
        console.error("Playback error:", e);
      }
    };

    playTrack(currentTrack.uri);

    // Update progress bar every second
    const interval = setInterval(async () => {
      try {
        const response = await fetch(
          `https://api.spotify.com/v1/me/player?device_id=${deviceId}`,
          {
            headers: fetchAuthHeaders(),
          }
        );

        if (response.ok) {
          const data = await response.json();
          if (data.item) {
            setCurrentTime(data.position_ms);
            setDuration(data.item.duration_ms);
            setPlayingState(data.is_playing);

            // Check if track ended naturally (fire only once)
            if (
              data.item &&
              data.position_ms >= data.item.duration_ms - 1000 &&
              !trackEndedRef.current
            ) {
              trackEndedRef.current = true;
              onTrackFinishedRef.current?.();
            }
          }
        }
      } catch (e) {
        console.error("Progress update error:", e);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [accessToken, deviceId, currentTrack]);

  // Handle SDK messages (Web Playback SDK postMessage)
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const data = event.data;
      if (data?.type === "player_update") {
        setCurrentTime(data.position_ms || 0);
        setPlayingState(data.playing);
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [deviceId]);

  // Load Spotify Web Playback SDK
  useEffect(() => {
    const loadSDK = () => {
      return new Promise<void>((resolve) => {
        if ((window as any).SPOTIFY_WIDGET_INITIALIZED) {
          resolve();
          return;
        }

        const script = document.createElement("script");
        script.src = "https://sdk.scdn.co/spotify-player.js";
        script.async = true;
        script.defer = true;
        script.onload = () => {
          (window as any).SPOTIFY_WIDGET_INITIALIZED = true;
          resolve();
        };
        script.onerror = () => resolve();
        document.head.appendChild(script);
      });
    };

    loadSDK().then(() => {
      if ((window as any).Spotify && (window as any).Widget) {
        try {
          const widget = new (window as any).Widget({
            client_name: clientName,
            onReady: (data: any) => {
              setDeviceId(data.device_id);
              console.log("Spotify Widget ready, device_id:", data.device_id);
            },
            onError: (err: any) => {
              console.error("Spotify Widget error:", err);
            },
          });
          // @ts-ignore
          (window as any).vibeWaveWidget = widget;
        } catch (e) {
          console.error("Failed to initialize Spotify Widget:", e);
        }
      }
    });
  }, [clientName]);

  const fetchAuthHeaders = useCallback((): HeadersInit => ({
    Authorization: `Bearer ${accessToken}`,
  }), [accessToken]);

  const handlePlayPause = useCallback(async () => {
    if (!deviceId || !accessToken) return;

    if (playing) {
      try {
        await fetch(`https://api.spotify.com/v1/me/player/pause?device_id=${deviceId}`, {
          method: "PUT",
          headers: fetchAuthHeaders(),
        });
        setPlayingState(false);
      } catch (e) {
        console.error("Pause error:", e);
      }
    } else {
      try {
        await fetch(`https://api.spotify.com/v1/me/player/play?device_id=${deviceId}`, {
          method: "PUT",
          headers: fetchAuthHeaders(),
        });
        setPlayingState(true);
      } catch (e) {
        console.error("Play error:", e);
      }
    }
  }, [deviceId, playing, fetchAuthHeaders]);

  const handlePrevious = useCallback(async () => {
    if (!deviceId || !accessToken) return;
    onPrevious?.();
    try {
      await fetch(`https://api.spotify.com/v1/me/player/previous?device_id=${deviceId}`, {
        method: "PUT",
        headers: fetchAuthHeaders(),
      });
    } catch (e) {
      console.error("Previous error:", e);
    }
  }, [deviceId, fetchAuthHeaders, onPrevious]);

  const handleNext = useCallback(async () => {
    if (!deviceId || !accessToken) return;

    // Check if it's an early skip (less than 30 seconds into the track)
    const isEarlySkip = currentTrack && currentTime > 0 && currentTime < 30000;

    if (isEarlySkip) {
      onEarlySkip?.(currentTrack);
    } else {
      onNormalNext?.();
    }

    try {
      await fetch(`https://api.spotify.com/v1/me/player/next?device_id=${deviceId}`, {
        method: "PUT",
        headers: fetchAuthHeaders(),
      });
    } catch (e) {
      console.error("Next error:", e);
    }
  }, [deviceId, currentTrack, currentTime, onEarlySkip, onNormalNext, fetchAuthHeaders]);

  const handleVolume = useCallback(async (val: number) => {
    setVolumeLevel(val);
    if (!deviceId || !accessToken) return;

    try {
      await fetch(
        `https://api.spotify.com/v1/me/player/volume?device_id=${deviceId}&volume_percentage=${Math.round(val * 100)}`,
        {
          method: "PUT",
          headers: fetchAuthHeaders(),
        }
      );
    } catch (e) {
      console.error("Volume error:", e);
    }
  }, [deviceId, fetchAuthHeaders]);

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div className="studio-panel rounded-xl flex flex-col lg:flex-row gap-6 items-start lg:items-center w-full relative overflow-hidden">
      {/* Decorative glow */}
      <div className="absolute top-0 right-0 bg-emerald-500/10 rounded-full blur-[100px] -top-24 -right-24 w-[400px] h-[400px] pointer-events-none" />

      {/* NOW PLAYING Block */}
      <div className="w-full lg:w-[320px] flex flex-col lg:flex-row gap-4 relative overflow-hidden z-10">
        {/* Album Art */}
        <div className="relative flex-1 min-w-0">
          {currentTrack?.albumArt ? (
            <img
              src={currentTrack.albumArt}
              alt={currentTrack.name}
              className="w-full h-48 object-cover rounded-lg transition-opacity duration-300 hover:opacity-80"
            />
          ) : (
            <div className="w-full h-48 bg-gradient-to-b from-[#1a1a1a] to-[#0a0a0a] flex items-center justify-center rounded-lg border border-white/10">
              <svg className="w-12 h-12 text-emerald-400" viewBox="0 0 24 24">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2ZM12 20c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8Z" />
              </svg>
            </div>
          )}

          {/* Now Playing Overlay */}
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-emerald-500/20 to-transparent p-4 z-10">
            <div className="text-[10px] font-mono text-emerald-400 uppercase tracking-wider">NOW PLAYING</div>
          </div>
        </div>

        {/* Track Info - Studio Typography */}
        <div className="flex-1 pl-4 flex flex-col gap-2">
          <div className="font-bold text-xl tracking-widest text-emerald-400 capitalize">
            {currentTrack?.name || "—"}
          </div>
          <div className="text-sm font-mono text-gray-300 capitalize">
            {currentTrack?.artist || "—"}
          </div>

          {/* Progress Bar */}
          <div className="flex items-center gap-2 pt-2">
            <span className="text-[10px] text-gray-500 font-mono uppercase">TIME</span>
            <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden relative">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-100"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <span className="text-[10px] text-gray-500 font-mono uppercase w-16 text-right">
              {formatTime(currentTime)}
            </span>
          </div>

          {/* Duration */}
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-gray-400 font-mono uppercase">DURATION</span>
            <span className="text-[10px] text-gray-400 font-mono">
              {formatTime(duration || currentTrack?.durationMs || 0)}
            </span>
          </div>

          {/* Volume Control */}
          <div className="pt-2">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-gray-500 font-mono uppercase">VOLUME</span>
              <span className="text-[10px] text-gray-400 font-mono">
                {Math.round(volumeLevel * 100)}%
              </span>
            </div>
            <div className="relative h-2 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                style={{ width: `${volumeLevel * 100}%` }}
              />
              <input
                type="range"
                min="0"
                max="100"
                value={Math.round(volumeLevel * 100)}
                onChange={(e) => handleVolume(parseInt(e.target.value) / 100)}
                className="studio-fader w-full h-full opacity-0 cursor-pointer accent-emerald-500 absolute inset-0"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Control Buttons */}
      <div className="flex gap-2 w-full lg:w-auto z-10">
        <button
          onClick={handlePrevious}
          className="studio-button flex-1 py-2 px-4 text-xs flex items-center justify-center gap-1"
          disabled={!currentTrack || !deviceId}
        >
          <SkipBack className="w-4 h-4" /> Previous
        </button>

        <button
          onClick={handlePlayPause}
          className="studio-button-primary flex-1 py-2 px-4 text-xs flex items-center justify-center gap-2"
          disabled={!currentTrack || !deviceId}
        >
          {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          {playing ? "Pause" : "Play"}
        </button>

        <button
          onClick={handleNext}
          className="studio-button flex-1 py-2 px-4 text-xs flex items-center justify-center gap-1"
          disabled={!currentTrack || !deviceId}
        >
          Next
        </button>
      </div>
    </div>
  );
}