"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useSession } from "next-auth/react";
import { ChevronRight, FolderOpen, FileMusic, Play, Terminal, X, Maximize2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { WaveTrack } from "@/types/vibewave";

interface TerminalPlaylistsProps {
  onPlayTrack: (track: WaveTrack) => void;
  onQueueTrack: (track: WaveTrack) => void;
  activeTrack?: WaveTrack;
  className?: string;
}

interface Playlist {
  id: string;
  name: string;
  description: string;
  images: { url: string }[];
  tracksCount: number;
  owner: string;
  public: boolean;
  collaborative: boolean;
  uri: string;
}

interface PlaylistTrackItem {
  id: string;
  uri: string;
  name: string;
  artist: string;
  albumArt: string;
  durationMs: number;
  addedAt: string;
}

type ViewMode = "root" | "playlist";
type CommandResult = { output: string[]; type: "success" | "error" | "info" };

export function TerminalPlaylists({
  onPlayTrack,
  onQueueTrack,
  activeTrack,
  className = "",
}: TerminalPlaylistsProps) {
  const { data: session } = useSession();
  const [viewMode, setViewMode] = useState<ViewMode>("root");
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [currentPlaylist, setCurrentPlaylist] = useState<Playlist | null>(null);
  const [playlistTracks, setPlaylistTracks] = useState<PlaylistTrackItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [commandHistory, setCommandHistory] = useState<string[]>([]);
  const [commandOutput, setCommandOutput] = useState<CommandResult[]>([]);
  const [currentCommand, setCurrentCommand] = useState("");
  const [cursorPosition, setCursorPosition] = useState(0);
  const [showCursor, setShowCursor] = useState(true);
  const terminalRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Blinking cursor
  useEffect(() => {
    const interval = setInterval(() => setShowCursor((prev) => !prev), 500);
    return () => clearInterval(interval);
  }, []);

  // Auto-scroll to bottom
  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [commandOutput, viewMode, playlists, playlistTracks]);

  // Focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Fetch playlists
  const fetchPlaylists = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/playlists", {
        headers: { Authorization: `Bearer ${session?.accessToken}` },
      });
      if (response.ok) {
        const data = await response.json();
        setPlaylists(data);
        addOutput("success", [
          `Found ${data.length} playlist(s)`,
          "",
          "Available commands:",
          "  ls                    - list playlists",
          "  cd <name|number>      - enter playlist",
          "  cd ..                 - go back to root",
          "  play <number>         - play track from playlist",
          "  queue <number>        - add track to AI wave queue",
          "  clear                 - clear terminal",
          "  help                  - show this help",
        ]);
      }
    } catch (e) {
      addOutput("error", ["Failed to load playlists"]);
    } finally {
      setLoading(false);
    }
  }, [session?.accessToken]);

  const fetchPlaylistTracks = useCallback(async (playlistId: string) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/playlists?playlistId=${playlistId}`, {
        headers: { Authorization: `Bearer ${session?.accessToken}` },
      });
      if (response.ok) {
        const data = await response.json();
        setPlaylistTracks(data);
        addOutput("success", [
          `Loaded ${data.length} track(s) from "${currentPlaylist?.name}"`,
          "",
          "Tracks listed as files (-rwxr--r-- track_XX.wav)",
          "Click a track or use: play <number> / queue <number>",
        ]);
      }
    } catch (e) {
      addOutput("error", ["Failed to load playlist tracks"]);
    } finally {
      setLoading(false);
    }
  }, [session?.accessToken, currentPlaylist?.name]);

  const addOutput = useCallback((type: CommandResult["type"], output: string[]) => {
    setCommandOutput((prev) => [...prev, { type, output }]);
  }, []);

  const addToHistory = useCallback((cmd: string) => {
    setCommandHistory((prev) => [...prev, cmd]);
  }, []);

  const executeCommand = useCallback(
    async (cmd: string) => {
      const trimmed = cmd.trim();
      if (!trimmed) return;

      addToHistory(trimmed);
      setCurrentCommand("");

      const parts = trimmed.split(/\s+/);
      const command = parts[0].toLowerCase();
      const args = parts.slice(1);

      if (viewMode === "root") {
        switch (command) {
          case "ls":
            if (playlists.length === 0) {
              addOutput("info", ["No playlists found"]);
            } else {
              const output = playlists.map((p, i) => {
                const perms = "drwxr-xr-x";
                const icon = p.collaborative ? "📁" : "📂";
                const tracks = p.tracksCount.toString().padStart(4);
                return `${perms} ${icon} ${String(i + 1).padStart(2)}  ${p.name}  [${tracks} tracks]`;
              });
              addOutput("success", output);
            }
            break;

          case "cd":
            if (!args[0]) {
              addOutput("error", ["Usage: cd <name|number>"]);
              break;
            }
            const target = args[0];
            let playlist: Playlist | undefined;
            if (/^\d+$/.test(target)) {
              playlist = playlists[parseInt(target) - 1];
            } else {
              playlist = playlists.find(
                (p) => p.name.toLowerCase() === target.toLowerCase()
              );
            }
            if (playlist) {
              setCurrentPlaylist(playlist);
              setViewMode("playlist");
              await fetchPlaylistTracks(playlist.id);
            } else {
              addOutput("error", [`Playlist not found: ${target}`]);
            }
            break;

          case "help":
            addOutput("info", [
              "Available commands:",
              "  ls                    - list playlists",
              "  cd <name|number>      - enter playlist",
              "  cd ..                 - go back to root",
              "  play <number>         - play track from playlist",
              "  queue <number>        - add track to AI wave queue",
              "  clear                 - clear terminal",
              "  help                  - show this help",
            ]);
            break;

          case "clear":
            setCommandOutput([]);
            break;

          default:
            addOutput("error", [`Command not found: ${command}`]);
        }
      } else {
        // Inside playlist
        switch (command) {
          case "ls":
            if (playlistTracks.length === 0) {
              addOutput("info", ["No tracks in this playlist"]);
            } else {
              const output = playlistTracks.map((t, i) => {
                const perms = "-rwxr--r--";
                const num = String(i + 1).padStart(3, "0");
                const duration = formatDuration(t.durationMs);
                return `${perms} ${num}  ${t.name}  [${t.artist}]  ${duration}`;
              });
              addOutput("success", output);
            }
            break;

          case "cd":
            if (args[0] === "..") {
              setViewMode("root");
              setCurrentPlaylist(null);
              setPlaylistTracks([]);
              addOutput("success", ["Returned to root directory"]);
            } else {
              addOutput("error", ["Usage: cd .. (to go back)"]);
            }
            break;

          case "play":
            if (!args[0] || !/^\d+$/.test(args[0])) {
              addOutput("error", ["Usage: play <track number>"]);
              break;
            }
            const playIdx = parseInt(args[0]) - 1;
            if (playlistTracks[playIdx]) {
              const track = playlistTracks[playIdx];
              onPlayTrack({
                id: track.id,
                uri: track.uri,
                name: track.name,
                artist: track.artist,
                albumArt: track.albumArt,
                durationMs: track.durationMs,
                curveStep: 0,
                targetFeatures: { energy: 0.5, valence: 0.5, tempo: 120, danceability: 0.5, acousticness: 0.5, instrumentalness: 0 },
                aiReason: "Manual selection from playlist",
              });
              addOutput("success", [`Playing: ${track.name} — ${track.artist}`]);
            } else {
              addOutput("error", ["Track not found"]);
            }
            break;

          case "queue":
            if (!args[0] || !/^\d+$/.test(args[0])) {
              addOutput("error", ["Usage: queue <track number>"]);
              break;
            }
            const queueIdx = parseInt(args[0]) - 1;
            if (playlistTracks[queueIdx]) {
              const track = playlistTracks[queueIdx];
              onQueueTrack({
                id: track.id,
                uri: track.uri,
                name: track.name,
                artist: track.artist,
                albumArt: track.albumArt,
                durationMs: track.durationMs,
                curveStep: 0,
                targetFeatures: { energy: 0.5, valence: 0.5, tempo: 120, danceability: 0.5, acousticness: 0.5, instrumentalness: 0 },
                aiReason: "Queued from playlist",
              });
              addOutput("success", [`Queued: ${track.name} — ${track.artist}`]);
            } else {
              addOutput("error", ["Track not found"]);
            }
            break;

          case "help":
            addOutput("info", [
              "Inside playlist commands:",
              "  ls                    - list tracks",
              "  cd ..                 - go back to root",
              "  play <number>         - play track in Spotify player",
              "  queue <number>        - add track to AI wave buffer",
              "  clear                 - clear terminal",
              "  help                  - show this help",
            ]);
            break;

          case "clear":
            setCommandOutput([]);
            break;

          default:
            addOutput("error", [`Command not found: ${command}`]);
        }
      }
    },
    [viewMode, playlists, playlistTracks, currentPlaylist, fetchPlaylistTracks, onPlayTrack, onQueueTrack, addOutput, addToHistory]
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      executeCommand(currentCommand);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (commandHistory.length > 0) {
        setCurrentCommand(commandHistory[commandHistory.length - 1]);
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setCurrentCommand("");
    }
  };

  const handleTrackClick = (track: PlaylistTrackItem, index: number) => {
    if (viewMode === "playlist") {
      const waveTrack: WaveTrack = {
        id: track.id,
        uri: track.uri,
        name: track.name,
        artist: track.artist,
        albumArt: track.albumArt,
        durationMs: track.durationMs,
        curveStep: 0,
        targetFeatures: { energy: 0.5, valence: 0.5, tempo: 120, danceability: 0.5, acousticness: 0.5, instrumentalness: 0 },
        aiReason: "Clicked from playlist terminal",
      };
      onPlayTrack(waveTrack);
    }
  };

  const handleTrackQueue = (track: PlaylistTrackItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const waveTrack: WaveTrack = {
      id: track.id,
      uri: track.uri,
      name: track.name,
      artist: track.artist,
      albumArt: track.albumArt,
      durationMs: track.durationMs,
      curveStep: 0,
      targetFeatures: { energy: 0.5, valence: 0.5, tempo: 120, danceability: 0.5, acousticness: 0.5, instrumentalness: 0 },
      aiReason: "Queued from playlist terminal",
    };
    onQueueTrack(waveTrack);
  };

  // Initial load
  useEffect(() => {
    if (session?.accessToken && viewMode === "root" && playlists.length === 0) {
      fetchPlaylists();
    }
  }, [session?.accessToken, viewMode, playlists.length, fetchPlaylists]);

  // Load tracks when entering playlist
  useEffect(() => {
    if (currentPlaylist && playlistTracks.length === 0) {
      fetchPlaylistTracks(currentPlaylist.id);
    }
  }, [currentPlaylist, playlistTracks.length, fetchPlaylistTracks]);

  function formatDuration(ms: number): string {
    const min = Math.floor(ms / 60000);
    const sec = Math.floor((ms % 60000) / 1000);
    return `${min}:${sec.toString().padStart(2, "0")}`;
  }

  const isActive = (track: PlaylistTrackItem) => activeTrack?.id === track.id;

  return (
    <div
      className={`studio-panel rounded-xl overflow-hidden font-mono ${className}`}
      role="terminal"
      aria-label="CLI Playlists Terminal"
    >
      {/* Terminal Header */}
      <div className="flex items-center gap-2 px-4 py-2 bg-[#0a0a0a] border-b border-white/10">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-3 rounded-full bg-red-500" />
          <div className="w-3 h-3 rounded-full bg-yellow-500" />
          <div className="w-3 h-3 rounded-full bg-green-500" />
        </div>
        <div className="flex-1 text-center text-[11px] text-gray-500 font-mono">
          root@vibewave:~/spotify/playlists$
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-gray-400">{viewMode === "root" ? "ROOT" : currentPlaylist?.name?.substring(0, 20)}</span>
          <Terminal className="w-4 h-4 text-cyan-400" />
        </div>
      </div>

      {/* Terminal Content */}
      <div
        ref={terminalRef}
        className="flex-1 overflow-y-auto p-4 space-y-1"
        style={{ fontSize: "12px", lineHeight: "1.6" }}
      >
        {/* Directory Listing */}
        {viewMode === "root" && playlists.length > 0 && !loading && (
          <div className="space-y-1">
            {playlists.map((playlist, index) => (
              <motion.div
                key={playlist.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.03 }}
                className="flex items-center gap-3 p-2 rounded hover:bg-white/5 cursor-pointer transition-colors"
                onClick={() => executeCommand(`cd ${index + 1}`)}
              >
                <span className="text-green-400">drwxr-xr-x</span>
                <FolderOpen className="w-4 h-4 text-cyan-400" />
                <span className="text-white font-mono">{playlist.name}</span>
                <span className="text-gray-500 ml-auto font-mono">
                  [{playlist.tracksCount.toString().padStart(4)} tracks]
                </span>
                {playlist.collaborative && (
                  <span className="text-[9px] text-purple-400 px-1.5 py-0.5 bg-purple-500/10 rounded">
                    COLLAB
                  </span>
                )}
              </motion.div>
            ))}
          </div>
        )}

        {viewMode === "playlist" && playlistTracks.length > 0 && !loading && (
          <div className="space-y-1">
            {playlistTracks.map((track, index) => (
              <motion.div
                key={track.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.02 }}
                className="flex items-center gap-3 p-2 rounded hover:bg-white/5 cursor-pointer transition-colors group"
                onClick={() => handleTrackClick(track, index)}
              >
                <span className="text-white/60">-rwxr--r--</span>
                <FileMusic className="w-4 h-4 text-cyan-400" />
                <span
                  className={`text-white font-mono truncate flex-1 ${
                    isActive(track) ? "text-cyan-400" : ""
                  }`}
                >
                  {track.name}
                </span>
                <span className="text-gray-500 font-mono hidden sm:block">
                  {track.artist}
                </span>
                <span className="text-gray-400 font-mono w-10 text-right">
                  {formatDuration(track.durationMs)}
                </span>
                <button
                  onClick={(e) => handleTrackQueue(track, e)}
                  className="opacity-0 group-hover:opacity-100 transition-opacity p-1 text-gray-500 hover:text-cyan-400"
                  aria-label="Queue track"
                >
                  <Play className="w-3 h-3" />
                </button>
              </motion.div>
            ))}
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="flex items-center gap-2 text-cyan-400">
            <div className="w-4 h-4 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
            <span>Loading...</span>
          </div>
        )}

        {/* Command Output */}
        <AnimatePresence>
          {commandOutput.map((result, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className={`space-y-1 ${
                result.type === "error" ? "text-red-400" :
                result.type === "success" ? "text-green-300" :
                "text-gray-400"
              }`}
            >
              {result.output.map((line, li) => (
                <div key={li} className="font-mono whitespace-pre-wrap">
                  {line}
                </div>
              ))}
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Command Input Line */}
        <div className="flex items-start gap-2 pt-2 border-t border-white/10 mt-2">
          <span className="text-cyan-400 font-mono whitespace-nowrap">
            root@vibewave:~/spotify/playlists/{viewMode === "root" ? "" : currentPlaylist?.name}{" "}
          </span>
          <span className="text-white font-mono">$</span>
          <input
            ref={inputRef}
            type="text"
            value={currentCommand}
            onChange={(e) => setCurrentCommand(e.target.value)}
            onKeyDown={handleKeyDown}
            className="flex-1 bg-transparent border-none outline-none text-white font-mono caret-cyan-400"
            placeholder="Type command..."
            spellCheck={false}
            autoFocus
          />
          {showCursor && <span className="text-cyan-400 font-mono animate-pulse">█</span>}
        </div>
      </div>

      {/* Click to focus */}
      <div
        className="absolute inset-0 pointer-events-none"
        onClick={() => inputRef.current?.focus()}
      />
    </div>
  );
}
