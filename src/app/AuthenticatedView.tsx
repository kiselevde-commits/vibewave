"use client";

import { useEffect, useState } from "react";
import { signIn, signOut, useSession } from "next-auth/react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AudioWaveform,
  Calendar,
  CloudSun,
  Command,
  CornerDownLeft,
  Folder,
  Globe,
  LogIn,
  LogOut,
  Moon,
  Music,
  Play,
  RefreshCw,
  Sparkles,
  Sun,
  Terminal as TerminalIcon,
  X,
  ArrowUpRight,
} from "lucide-react";
import {
  EnvironmentContext,
  PlaylistFolder,
  PlaylistTrackItem,
  UserTasteDNA,
  WaveSliders,
  WaveTrack,
} from "@/types/vibewave";
import { SpotifyWebPlayer } from "@/components/SpotifyWebPlayer";

const SPRING = { type: "spring" as const, stiffness: 360, damping: 28 };

export default function AuthenticatedView() {
  const { data: session, status } = useSession();

  // Theme: "obsidian" (Linear/Raycast Dark) | "alabaster" (Foobar2000/Teenage Engineering Light)
  const [theme, setTheme] = useState<"obsidian" | "alabaster">("obsidian");
  const isDark = theme === "obsidian";

  // Context & DNA State
  const [envContext, setEnvContext] = useState<EnvironmentContext | null>(null);
  const [tasteDNA, setTasteDNA] = useState<UserTasteDNA | null>(null);
  const [loadingContext, setLoadingContext] = useState<boolean>(false);

  // Hybrid Controller State
  const [prompt, setPrompt] = useState<string>("");
  const [contextMode, setContextMode] = useState<boolean>(true);
  const [sliders, setSliders] = useState<WaveSliders>({
    energy: 0.62,
    mood: 0.54,
    tempo: 0.52,
    bass: 0.65,
  });

  // Wave & Playback State
  const [waveTitle, setWaveTitle] = useState<string>("NEURAL WAVE // READY");
  const [curveSummary, setCurveSummary] = useState<string>(
    "Ожидание инициализации кривой потока"
  );
  const [queue, setQueue] = useState<WaveTrack[]>([]);
  const [currentTrack, setCurrentTrack] = useState<WaveTrack | null>(null);
  const [history, setHistory] = useState<WaveTrack[]>([]);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [generatingWave, setGeneratingWave] = useState<boolean>(false);
  const [replenishing, setReplenishing] = useState<boolean>(false);
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [skippedArtists, setSkippedArtists] = useState<string[]>([]);

  // CLI Explorer State
  const [folders, setFolders] = useState<PlaylistFolder[]>([]);
  const [activeFolder, setActiveFolder] = useState<PlaylistFolder | null>(null);
  const [folderTracks, setFolderTracks] = useState<PlaylistTrackItem[]>([]);
  const [cliLoading, setCliLoading] = useState<boolean>(false);
  const [cliCommand, setCliCommand] = useState<string>("");
  const [cliOutput, setCliOutput] = useState<string>(
    "MOUNTED SPOTIFY VFS // TYPE 'cd <index>', 'play <index>', 'wave <index>', 'cd ..'"
  );

  // 1. Fetch Account DNA, Weather & Holidays
  useEffect(() => {
    if (status !== "authenticated") return;
    setLoadingContext(true);

    const loadTelemetry = (lat?: number, lon?: number) => {
      const qs = lat && lon ? `?lat=${lat}&lon=${lon}` : "";
      fetch(`/api/context${qs}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.envContext) {
            setEnvContext(data.envContext);
            setSliders(data.envContext.suggestedSliders);
          }
          if (data.tasteDNA) setTasteDNA(data.tasteDNA);
        })
        .finally(() => setLoadingContext(false));
    };

    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (p) => loadTelemetry(p.coords.latitude, p.coords.longitude),
        () => loadTelemetry()
      );
    } else {
      loadTelemetry();
    }

    // Load CLI Root Playlists
    setCliLoading(true);
    fetch("/api/playlists")
      .then((r) => r.json())
      .then((d) => {
        if (d.folders) setFolders(d.folders);
      })
      .finally(() => setCliLoading(false));
  }, [status]);

  // 2. Generate 5-Track AI Wave Curve
  const handleGenerateWave = async (overridePrompt?: string) => {
    setGeneratingWave(true);
    try {
      const activePrompt =
        overridePrompt !== undefined ? overridePrompt : prompt;
      const res = await fetch("/api/wave/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: activePrompt,
          sliders,
          contextMode,
          envContext,
          tasteDNA,
          excludedTrackIds: excludedIds,
          skippedArtists,
        }),
      });
      const data = await res.json();
      if (data.queue?.length) {
        setWaveTitle(data.waveTitle || "NEURAL FLOW // ACTIVE");
        setCurveSummary(
          data.curveSummary || "Адаптивная траектория синхронизирована"
        );
        setQueue(data.queue);
        setCurrentTrack(data.queue[0]);
        // Добавляем только текущий трек в исключённые, чтобы не блокировать весь каталог
        setExcludedIds((prev) => {
          const next = [...prev, data.queue[0].id];
          // Ограничиваем историю исключений последними 200 треками
          if (next.length > 200) next.splice(0, next.length - 200);
          return next;
        });
      }
    } finally {
      setGeneratingWave(false);
    }
  };

  // 3. Replenish 5th Track on Skip / Queue Eject
  const replenishTail = async (
    updatedQueue: WaveTrack[],
    dismissed: WaveTrack,
    reason: "SKIP_EARLY" | "QUEUE_REMOVE" | "TRACK_FINISHED"
  ) => {
    setReplenishing(true);
    try {
      const res = await fetch("/api/wave/replenish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentQueue: updatedQueue,
          dismissedTrack: dismissed,
          reason,
          sliders,
          prompt,
          envContext,
          tasteDNA,
          excludedTrackIds: excludedIds,
          skippedArtists,
        }),
      });
      const data = await res.json();
      if (data.track) {
        setQueue((prev) => [...prev, data.track]);
        setExcludedIds((prev) => [...prev, data.track.id]);
      }
    } finally {
      setReplenishing(false);
    }
  };

  const advanceQueue = (
    reason: "SKIP_EARLY" | "TRACK_FINISHED",
    skippedTrack?: WaveTrack
  ) => {
    if (!queue.length) return;
    const idx = queue.findIndex((t) => t.id === currentTrack?.id);
    const remaining =
      idx >= 0 ? queue.filter((_, i) => i !== idx) : queue.slice(1);

    if (currentTrack) setHistory((h) => [currentTrack, ...h.slice(0, 19)]);

    if (remaining.length > 0) {
      setCurrentTrack(remaining[0]);
      setQueue(remaining);
      replenishTail(
        remaining,
        skippedTrack || currentTrack || remaining[0],
        reason
      );
    }
  };

  const handleEarlySkip = (skipped: WaveTrack) => {
    const artist = skipped.artist.split(",")[0].trim();
    setSkippedArtists((prev) =>
      prev.includes(artist) ? prev : [...prev, artist]
    );
    advanceQueue("SKIP_EARLY", skipped);
  };

  const handleEjectFromQueue = (removed: WaveTrack) => {
    const artist = removed.artist.split(",")[0].trim();
    setSkippedArtists((prev) =>
      prev.includes(artist) ? prev : [...prev, artist]
    );
    const updated = queue.filter((t) => t.id !== removed.id);
    setQueue(updated);
    if (currentTrack?.id === removed.id && updated.length > 0) {
      setCurrentTrack(updated[0]);
    }
    replenishTail(updated, removed, "QUEUE_REMOVE");
  };

  // 4. CLI Directory Navigation
  const openCliFolder = (folder: PlaylistFolder) => {
    setActiveFolder(folder);
    setCliLoading(true);
    setCliOutput(`MOUNTING /playlists/${folder.name}...`);
    fetch(`/api/playlists?playlistId=${folder.id}`)
      .then((r) => r.json())
      .then((d) => {
        setFolderTracks(d.tracks || []);
        setCliOutput(
          `DIR /${folder.name} // ${d.tracks?.length || 0} OBJECTS LOADED`
        );
      })
      .finally(() => setCliLoading(false));
  };

  const playFromCli = (item: PlaylistTrackItem) => {
    const directTrack: WaveTrack = {
      id: item.id,
      uri: item.uri,
      name: item.name,
      artist: item.artist,
      albumArt: item.albumArt,
      durationMs: item.durationMs,
      previewUrl: null,
      curveStep: 1,
      targetFeatures: {
        energy: sliders.energy,
        valence: sliders.mood,
        tempo: Math.round(60 + sliders.tempo * 120),
        danceability: 0.7,
        acousticness: 0.2,
        instrumentalness: 0.25,
      },
      aiReason: `DIRECT MOUNT // ${activeFolder?.name || "ROOT"}`,
    };
    setCurrentTrack(directTrack);
    setQueue((prev) => [
      directTrack,
      ...prev.filter((t) => t.id !== directTrack.id).slice(0, 4),
    ]);
    setCliOutput(`STREAMING: ${item.artist} — ${item.name}`);
  };

  const executeCliCommand = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = cliCommand.trim();
    if (!raw) return;
    setCliCommand("");

    const [verb, ...rest] = raw.split(" ");
    const arg = rest.join(" ");

    if (verb === "cd") {
      if (arg === ".." || arg === "/") {
        setActiveFolder(null);
        setFolderTracks([]);
        setCliOutput("RETURNED TO /root/playlists");
        return;
      }
      const n = parseInt(arg, 10) - 1;
      const target =
        !isNaN(n) && folders[n]
          ? folders[n]
          : folders.find((f) =>
              f.name.toLowerCase().includes(arg.toLowerCase())
            );
      if (target) openCliFolder(target);
      else setCliOutput(`ERR: DIRECTORY '${arg}' NOT FOUND`);
      return;
    }

    if (verb === "play" && activeFolder) {
      const n = parseInt(arg, 10) - 1;
      if (!isNaN(n) && folderTracks[n]) playFromCli(folderTracks[n]);
      else setCliOutput(`ERR: TRACK #${arg} OUT OF RANGE`);
      return;
    }

    if (verb === "wave" && activeFolder) {
      const n = parseInt(arg, 10) - 1;
      if (!isNaN(n) && folderTracks[n]) {
        const seed = folderTracks[n];
        const seedText = `Построй волну вокруг ${seed.artist} — ${seed.name}`;
        setPrompt(seedText);
        handleGenerateWave(seedText);
        setCliOutput(`SEEDING AI WAVE FROM ${seed.name}...`);
      }
      return;
    }

    setCliOutput("COMMANDS: cd <num>, cd .., play <num>, wave <num>");
  };

  // Compute SVG Bezier Path for the 5-track Wave Curve
  const buildBezierPath = () => {
    const pts =
      queue.length > 0
        ? queue.slice(0, 5).map((t, i) => ({
            x: 40 + i * 110,
            y: 95 - t.targetFeatures.energy * 70,
          }))
        : [0, 1, 2, 3, 4].map((i) => ({
            x: 40 + i * 110,
            y:
              95 -
              Math.min(
                0.95,
                Math.max(0.15, sliders.energy + Math.sin(i * 1.1) * 0.14)
              ) *
                70,
          }));

    if (pts.length === 0) return { d: "", pts: [] };
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const midX = (pts[i].x + pts[i + 1].x) / 2;
      d += ` C ${midX} ${pts[i].y}, ${midX} ${pts[i + 1].y}, ${pts[i + 1].x} ${pts[i + 1].y}`;
    }
    return { d, pts };
  };

  const { d: curvePath, pts: curvePoints } = buildBezierPath();

  // Dynamic surface classes
  const canvasCls = isDark
    ? "bg-[#08090A] text-[#F3F4F6]"
    : "bg-[#F4F3EF] text-[#111214]";
  const cardCls = isDark
    ? "bg-white/[0.028] backdrop-blur-2xl border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.09)]"
    : "bg-white/80 backdrop-blur-xl border border-black/[0.09] shadow-[0_1px_2px_rgba(0,0,0,0.03),inset_0_1px_0_0_rgba(255,255,255,0.9)]";
  const mutedText = isDark ? "text-zinc-500" : "text-zinc-500";
  const accentText = isDark ? "text-emerald-400" : "text-[#FF4F00]";
  const accentBg = isDark
    ? "bg-emerald-500 text-black hover:bg-emerald-400"
    : "bg-[#FF4F00] text-white hover:bg-[#E04600]";

  return (
    <div className={`min-h-screen lg:h-screen lg:overflow-hidden flex flex-col p-3.5 gap-3.5 select-none transition-colors duration-300 ${canvasCls}`}>
      {/* TOP TELEMETRY BAR */}
      <header className={`h-12 px-4 rounded-xl flex items-center justify-between shrink-0 ${cardCls}`}>
        <div className="flex items-center gap-3">
          <AudioWaveform className={`w-4 h-4 ${accentText}`} />
          <span className="text-xs font-bold tracking-widest uppercase">
            VibeWave
          </span>
          <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${isDark ? "border-white/10 bg-white/[0.03] text-zinc-400" : "border-black/10 bg-black/[0.03] text-zinc-600"}`}>
            DS-4.1-FLASH
          </span>
        </div>

        {/* CONTEXTUAL ENGINE PILLS */}
        <div className="hidden md:flex items-center gap-2 font-mono text-[11px] tabular-nums">
          {loadingContext || !envContext ? (
            <span className={mutedText}>CALIBRATING SENSORS...</span>
          ) : (
            <>
              <span className={`px-2.5 py-1 rounded-md border ${isDark ? "border-white/[0.07] bg-white/[0.02]" : "border-black/[0.08] bg-black/[0.02]"}`}>
                {envContext.dayOfWeek} · {envContext.formattedTime} ({envContext.timeOfDay})
              </span>
              <span className={`px-2.5 py-1 rounded-md border flex items-center gap-1.5 ${isDark ? "border-white/[0.07] bg-white/[0.02]" : "border-black/[0.08] bg-black/[0.02]"}`}>
                <CloudSun className={`w-3.5 h-3.5 ${accentText}`} />
                {envContext.weather.condition},{" "}
                {envContext.weather.tempC > 0
                  ? `+${envContext.weather.tempC}`
                  : envContext.weather.tempC}
                °C
              </span>
              <span className={`px-2.5 py-1 rounded-md border ${accentText} ${isDark ? "border-emerald-500/25 bg-emerald-500/[0.06]" : "border-[#FF4F00]/25 bg-[#FF4F00]/[0.06]"}`}>
                {envContext.holiday
                  ? envContext.holiday
                  : envContext.isWeekend
                  ? "WEEKEND HORIZON"
                  : "WEEKDAY FOCUS"}
              </span>
            </>
          )}
        </div>

        {/* THEME SWITCH & ACCOUNT */}
        <div className="flex items-center gap-2.5 font-mono text-[11px]">
          <button
            type="button"
            onClick={() => setTheme(isDark ? "alabaster" : "obsidian")}
            className={`px-2.5 py-1 rounded-lg border flex items-center gap-1.5 transition ${isDark ? "border-white/10 bg-white/[0.04] hover:bg-white/[0.08]" : "border-black/10 bg-black/[0.04] hover:bg-black/[0.08]"}`}
            title="Переключить тему: Carbon Obsidian / Alabaster Foobar"
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{isDark ? "OBSIDIAN" : "ALABASTER"}</span>
          </button>

          <button
            type="button"
            onClick={() => signOut()}
            className="p-1.5 rounded-lg opacity-60 hover:opacity-100 transition"
            title="Выйти"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* MAIN 12-COLUMN BENTO WORKSPACE */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3.5 min-h-0">
        {/* COLUMN 1 (4 COLS): AI COMMAND & STUDIO FADERS */}
        <section className="lg:col-span-4 flex flex-col gap-3.5 min-h-0">
          {/* AI PROMPT BOX */}
          <div className={`p-4 rounded-2xl flex flex-col gap-3 ${cardCls}`}>
            <div className="flex items-center justify-between">
              <span className={`text-[10px] font-mono tracking-widest uppercase flex items-center gap-1.5 ${mutedText}`}>
                <Command className="w-3 h-3" /> VIBE DIRECTIVE
              </span>
              <button
                type="button"
                onClick={() => setContextMode(!contextMode)}
                className={`text-[10px] font-mono px-2 py-0.5 rounded border flex items-center gap-1 transition ${contextMode ? `${accentText} border-current/30 bg-current/5` : `${mutedText} border-transparent`}`}
              >
                <Globe className="w-3 h-3" />
                CTX SEED: {contextMode ? "ON" : "OFF"}
              </button>
            </div>

            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleGenerateWave()}
              placeholder="Опиши вайб (напр. 'Minimal dub techno for rainy coding')..."
              className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-mono outline-none border transition ${isDark ? "bg-black/50 border-white/[0.08] focus:border-emerald-400 placeholder:text-zinc-600" : "bg-[#EBE9E2]/70 border-black/[0.08] focus:border-[#FF4F00] placeholder:text-zinc-400"}`}
            />

            <button
              type="button"
              disabled={generatingWave}
              onClick={() => handleGenerateWave()}
              className={`w-full py-2.5 px-4 rounded-xl font-mono text-xs font-bold tracking-widest uppercase flex items-center justify-center gap-2 transition disabled:opacity-50 ${accentBg}`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {generatingWave ? "SYNTHESIZING 5-STEP WAVE..." : "LAUNCH AI WAVE"}
            </button>
          </div>

          {/* TACTILE STUDIO FADERS */}
          <div className={`p-4 rounded-2xl flex-1 flex flex-col justify-between ${cardCls}`}>
            <div>
              <div className="flex items-center justify-between mb-4">
                <span className={`text-[10px] font-mono tracking-widest uppercase ${mutedText}`}>
                  PARAMETRIC CONSOLE
                </span>
                {envContext && (
                  <button
                    type="button"
                    onClick={() => setSliders(envContext.suggestedSliders)}
                    className={`text-[10px] font-mono flex items-center gap-1 hover:underline ${accentText}`}
                  >
                    <RefreshCw className="w-3 h-3" /> SYNC WEATHER
                  </button>
                )}
              </div>

              <div className="space-y-4">
                {([
                  {
                    k: "energy",
                    label: "ENERGY",
                    fmt: (v: number) => `${Math.round(v * 100)}%`,
                  },
                  {
                    k: "mood",
                    label: "VALENCE",
                    fmt: (v: number) => `${Math.round(v * 100)}%`,
                  },
                  {
                    k: "tempo",
                    label: "TEMPO",
                    fmt: (v: number) => `${Math.round(60 + v * 120)} BPM`,
                  },
                  {
                    k: "bass",
                    label: "LOW END",
                    fmt: (v: number) => `${Math.round(v * 100)}%`,
                  },
                ] as const).map((item) => (
                  <div key={item.k} className="space-y-1.5">
                    <div className="flex justify-between font-mono text-[11px] tabular-nums">
                      <span className="font-medium">{item.label}</span>
                      <span className={accentText}>
                        {item.fmt(sliders[item.k])}
                      </span>
                    </div>
                    <div className={`relative h-2 rounded-full flex items-center ${isDark ? "bg-white/[0.07]" : "bg-black/[0.08]"}`}>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.01}
                        value={sliders[item.k]}
                        onChange={(e) =>
                          setSliders({
                            ...sliders,
                            [item.k]: parseFloat(e.target.value),
                          })
                        }
                        className={`w-full studio-fader ${accentText}`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* DNA GENRE TAGS */}
            <div className="pt-4 border-t border-current/[0.07]">
              <div className={`text-[10px] font-mono uppercase tracking-widest mb-2 ${mutedText}`}>
                ACCOUNT DNA SIGNATURE
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(tasteDNA?.topGenres?.slice(0, 6) || ["scanning-profile"]).map(
                  (g) => (
                    <span
                      key={g}
                      className={`text-[10px] font-mono px-2 py-0.5 rounded border ${isDark ? "border-white/[0.07] bg-white/[0.02] text-zinc-400" : "border-black/[0.08] bg-black/[0.03] text-zinc-700"}`}
                    >
                      {g}
                    </span>
                  )
                )}
              </div>
            </div>
          </div>
        </section>

        {/* COLUMN 2 (5 COLS): BEZIER WAVE CURVE, PLAYER & CLI EXPLORER */}
        <section className="lg:col-span-5 flex flex-col gap-3.5 min-h-0">
          {/* LIVE SVG BEZIER WAVE TRAJECTORY */}
          <div className={`p-4 rounded-2xl shrink-0 ${cardCls}`}>
            <div className="flex items-center justify-between mb-1 font-mono text-[10px]">
              <span className="font-bold tracking-widest uppercase">
                {waveTitle}
              </span>
              <span className={mutedText}>{curveSummary}</span>
            </div>

            <div className="relative h-24 w-full overflow-hidden">
              <svg
                viewBox="0 0 520 110"
                className="w-full h-full overflow-visible"
              >
                {/* Horizontal Reference Grid Lines */}
                <line
                  x1="0"
                  y1="25"
                  x2="520"
                  y2="25"
                  stroke="currentColor"
                  strokeOpacity="0.07"
                  strokeDasharray="3 3"
                />
                <line
                  x1="0"
                  y1="60"
                  x2="520"
                  y2="60"
                  stroke="currentColor"
                  strokeOpacity="0.07"
                  strokeDasharray="3 3"
                />
                <line
                  x1="0"
                  y1="95"
                  x2="520"
                  y2="95"
                  stroke="currentColor"
                  strokeOpacity="0.07"
                />

                {/* Smooth Bezier Curve */}
                <motion.path
                  d={curvePath}
                  fill="none"
                  stroke={isDark ? "#10B981" : "#FF4F00"}
                  strokeWidth="2.2"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.6, ease: "easeOut" }}
                />

                {/* 5 Horizon Nodes */}
                {curvePoints.map((pt, i) => (
                  <g key={i}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={i === 0 && isPlaying ? 5.5 : 4}
                      fill={isDark ? "#10B981" : "#FF4F00"}
                    />
                    <text
                      x={pt.x}
                      y={pt.y - 10}
                      textAnchor="middle"
                      fill="currentColor"
                      opacity="0.55"
                      fontSize="9"
                      fontFamily="monospace"
                    >
                      0{i + 1}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </div>

          {/* SPOTIFY WEB PLAYBACK SDK MODULE */}
          <div className="shrink-0">
            <SpotifyWebPlayer
              accessToken={session?.user ? (session.user as any).accessToken || "" : ""}
              currentTrack={currentTrack}
              onTrackFinished={() => advanceQueue("TRACK_FINISHED")}
              onEarlySkip={handleEarlySkip}
              onNormalNext={() => advanceQueue("TRACK_FINISHED")}
              onPrevious={() => {
                if (history.length > 0) {
                  const prev = history[0];
                  setHistory((h) => h.slice(1));
                  setCurrentTrack(prev);
                }
              }}
              onPlayingChange={setIsPlaying}
            />
          </div>

          {/* CLI PLAYLIST DIRECTORY EXPLORER */}
          <div className={`p-3.5 rounded-2xl flex-1 flex flex-col min-h-0 font-mono text-xs ${cardCls}`}>
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-current/[0.08]">
              <div className="flex items-center gap-2 text-[11px]">
                <TerminalIcon className={`w-3.5 h-3.5 ${accentText}`} />
                <span className="font-semibold truncate">
                  root@vibewave:~/playlists
                  {activeFolder ? `/${activeFolder.name}` : ""}$
                </span>
              </div>
              {activeFolder && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveFolder(null);
                    setFolderTracks([]);
                  }}
                  className={`text-[10px] px-2 py-0.5 rounded border border-current/15 ${accentText}`}
                >
                  cd ..
                </button>
              )}
            </div>

            <div className={`text-[10px] mb-2 truncate ${mutedText}`}>
              {">"} {cliOutput}
            </div>

            <div className="flex-1 overflow-y-auto space-y-1 pr-1 min-h-0">
              {cliLoading ? (
                <div className={`py-6 text-center text-[11px] animate-pulse ${mutedText}`}>
                  READING SPOTIFY VIRTUAL FILE SYSTEM...
                </div>
              ) : !activeFolder ? (
                folders.map((f, i) => (
                  <div
                    key={f.id}
                    onClick={() => openCliFolder(f)}
                    className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-current/[0.05] cursor-pointer transition"
                  >
                    <span className={`w-5 text-[10px] ${mutedText}`}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className={`text-[10px] hidden sm:inline ${mutedText}`}>
                      drwxr-xr-x
                    </span>
                    <Folder className={`w-3.5 h-3.5 shrink-0 ${accentText}`} />
                    <span className="truncate font-medium">{f.name}/</span>
                    <span className={`ml-auto text-[10px] tabular-nums ${mutedText}`}>
                      {f.tracksTotal}
                    </span>
                  </div>
                ))
              ) : (
                folderTracks.map((t, i) => (
                  <div
                    key={`${t.id}-${i}`}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-current/[0.05] transition"
                  >
                    <span className={`w-5 text-[10px] ${mutedText}`}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <Music className={`w-3 h-3 shrink-0 ${accentText}`} />
                    <span
                      onClick={() => playFromCli(t)}
                      className="flex-1 truncate cursor-pointer text-[11px]"
                    >
                      {t.artist} — {t.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => playFromCli(t)}
                      className="px-1.5 py-0.5 rounded text-[9px] border border-current/15 hover:bg-current/10"
                    >
                      PLAY
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const seed = `Построй волну вокруг ${t.artist} - ${t.name}`;
                        setPrompt(seed);
                        handleGenerateWave(seed);
                      }}
                      className={`px-1.5 py-0.5 rounded text-[9px] border border-current/20 ${accentText}`}
                    >
                      SEED
                    </button>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={executeCliCommand}
              className="mt-2 pt-2 border-t border-current/[0.08] flex items-center gap-2 text-[11px]"
            >
              <span className={accentText}>$</span>
              <input
                type="text"
                value={cliCommand}
                onChange={(e) => setCliCommand(e.target.value)}
                placeholder="cd 1 | play 2 | wave 3 | cd .."
                className="flex-1 bg-transparent outline-none placeholder:opacity-35"
              />
              <CornerDownLeft className="w-3 h-3 opacity-40" />
            </form>
          </div>
        </section>

        {/* COLUMN 3 (3 COLS): EVENT HORIZON (OPEN 5-TRACK AI QUEUE) */}
        <aside className={`lg:col-span-3 p-4 rounded-2xl flex flex-col justify-between min-h-0 ${cardCls}`}>
          <div className="flex flex-col min-h-0 flex-1">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-current/[0.08]">
              <div>
                <h2 className="text-xs font-bold tracking-widest uppercase">
                  EVENT HORIZON
                </h2>
                <p className={`text-[10px] font-mono ${mutedText}`}>
                  5-TRACK LIVE AI BUFFER
                </p>
              </div>
              <span className={`text-[10px] font-mono px-2 py-0.5 rounded border border-current/15 ${accentText}`}>
                LIVE
              </span>
            </div>

            {queue.length === 0 ? (
              <div className={`flex-1 flex flex-col items-center justify-center text-center p-6 font-mono text-xs ${mutedText}`}>
                <Sparkles className={`w-5 h-5 mb-2 ${accentText}`} />
                Нажми LAUNCH AI WAVE для расчета 5 шагов волны
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                <AnimatePresence initial={false}>
                  {queue.map((track, idx) => {
                    const active = track.id === currentTrack?.id;
                    return (
                      <motion.div
                        key={track.id}
                        layout
                        initial={{ opacity: 0, y: 10, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, x: 30, scale: 0.94 }}
                        transition={SPRING}
                        className={`group p-2.5 rounded-xl border flex items-center gap-2.5 transition ${active ? (isDark ? "bg-emerald-500/[0.09] border-emerald-500/40" : "bg-[#FF4F00]/[0.08] border-[#FF4F00]/40") : (isDark ? "bg-white/[0.015] border-white/[0.06] hover:border-white/[0.15]" : "bg-black/[0.015] border-black/[0.07] hover:border-black/[0.2]")}`}
                      >
                        <img
                          src={track.albumArt}
                          alt={track.name}
                          onClick={() => setCurrentTrack(track)}
                          className="w-10 h-10 rounded-lg object-cover shrink-0 cursor-pointer"
                        />

                        <div
                          onClick={() => setCurrentTrack(track)}
                          className="flex-1 min-w-0 cursor-pointer"
                        >
                          <div className="flex items-center gap-1.5">
                            <span className={`font-mono text-[10px] font-bold ${accentText}`}>
                              0{idx + 1}
                            </span>
                            <p className="text-xs font-medium truncate">
                              {track.name}
                            </p>
                          </div>
                          <p className={`text-[11px] truncate ${mutedText}`}>
                            {track.artist}
                          </p>
                          <div className="flex items-center gap-2 mt-1 font-mono text-[9px] tabular-nums">
                            <span className={accentText}>
                              E:{track.targetFeatures.energy.toFixed(2)} ·{" "}
                              {Math.round(track.targetFeatures.tempo)} BPM
                            </span>
                            <span className={`truncate ${mutedText}`}>
                              {track.aiReason}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleEjectFromQueue(track)}
                          title="Исключить из волны и пересчитать хвост"
                          className="p-1 rounded-md opacity-40 hover:opacity-100 hover:bg-red-500/15 hover:text-red-400 transition"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>

                {replenishing && (
                  <div className={`p-2.5 rounded-xl border border-dashed border-current/25 font-mono text-[10px] animate-pulse flex items-center justify-between ${accentText}`}>
                    <span>DEEPSEEK 4.1 // RE-SYNTHESIZING NODE 05...</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </div>
                )}
              </div>
            )}
          </div>

          <div className={`pt-3 mt-3 border-t border-current/[0.08] flex items-center justify-between font-mono text-[10px] ${mutedText}`}>
            <span>{"SKIP <30S = AUTO-LEARN"}</span>
            <span className={accentText}>5-NODE HORIZON</span>
          </div>
        </aside>
      </main>
    </div>
  );
}