"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Zap, Loader2 } from "lucide-react";
import { WaveTrack } from "@/types/vibewave";

interface LiveQueueBufferProps {
  queue: WaveTrack[];
  onReplenish: (params: {
    currentQueue: WaveTrack[];
    dismissedTrack: WaveTrack;
    reason: "SKIP_EARLY" | "QUEUE_REMOVE";
  }) => void;
  currentTrack?: WaveTrack;
  isLoadingReplenish?: boolean;
  replenishIndex?: number;
}

export function LiveQueueBuffer({
  queue = [],
  onReplenish,
  currentTrack,
  isLoadingReplenish = false,
  replenishIndex,
}: LiveQueueBufferProps) {
  const [removingIndex, setRemovingIndex] = useState<number | null>(null);

  const handleRemove = useCallback(
    (index: number, track: WaveTrack) => {
      setRemovingIndex(index);
      // Animate out, then call replenish
      setTimeout(() => {
        onReplenish({
          currentQueue: queue,
          dismissedTrack: track,
          reason: "QUEUE_REMOVE",
        });
        setRemovingIndex(null);
      }, 300);
    },
    [queue, onReplenish]
  );

  return (
    <div className="w-full lg:w-[320px] space-y-4 z-10">
      {/* Header */}
      <div className="flex items-center justify-between z-10">
        <div>
          <div className="text-[10px] font-mono text-cyan-400 uppercase tracking-wider">
            THE QUEUE / BUFFER
          </div>
          <div className="text-[10px] text-gray-500 font-mono uppercase tracking-widest">
            5 TRACKS LIVE AI FLOW
          </div>
        </div>
        <div className="flex items-center gap-1 z-10">
          <div className="w-2 h-2 bg-cyan-400 rounded-full animate-pulse" />
          <span className="text-[10px] text-cyan-400 font-mono">LIVE</span>
        </div>
      </div>

      {/* Queue Items */}
      <div className="space-y-2 z-10">
        <AnimatePresence>
          {queue.map((track, index) => (
            <motion.div
              key={`${track.id}-${index}`}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20, height: 0, paddingTop: 0, paddingBottom: 0, marginTop: 0, marginBottom: 0 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
            >
              {removingIndex === index ? (
                // Skeleton while replenishing
                <motion.div
                  className="relative p-4 bg-white/5 backdrop-blur-xl border border-white/10 rounded-lg overflow-hidden"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.3 }}
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-cyan-500/10 via-transparent to-purple-500/10" />
                  <div className="relative flex items-center gap-3 z-10">
                    <div className="w-12 h-12 rounded bg-gradient-to-r from-white/5 to-white/10 animate-pulse" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-3/4 bg-gradient-to-r from-white/5 to-white/10 animate-pulse rounded" />
                      <div className="h-3 w-1/2 bg-gradient-to-r from-white/5 to-white/10 animate-pulse rounded" />
                      <div className="flex items-center gap-2">
                        <Zap className="w-3 h-3 text-cyan-400/50" />
                        <div className="h-3 w-20 bg-gradient-to-r from-white/5 to-white/10 animate-pulse rounded" />
                      </div>
                    </div>
                  </div>
                  <div className="absolute bottom-2 right-2 z-10">
                    <span className="text-[10px] font-mono text-cyan-400 uppercase tracking-wider animate-pulse">
                      RECALCULATING WAVE...
                    </span>
                  </div>
                </motion.div>
              ) : (
                <div
                  className="studio-card group relative z-10"
                >
                  {/* Glow accent */}
                  <div className="studio-card-header-accent" />

                  {/* AI Pick Badge */}
                  <div className="absolute top-3 right-3 z-20">
                    <span className="text-[9px] font-mono text-cyan-400 px-2 py-0.5 bg-cyan-500/10 border border-cyan-500/30 rounded uppercase tracking-wider">
                      AI PICK
                    </span>
                  </div>

                  {/* Track Card */}
                  <div className="flex items-center gap-3 relative z-10">
                    {/* Album Art */}
                    <div className="relative z-10">
                      {track.albumArt
                        ? (
                          <img
                            src={track.albumArt}
                            alt={track.name}
                            className="w-12 h-12 object-cover rounded transition-opacity duration-300 hover:opacity-80 border border-white/10"
                          />
                        )
                        : (
                          <div className="w-12 h-12 bg-gradient-to-br from-[#1a1a1a] to-[#0a0a0a] flex items-center justify-center rounded border border-white/10">
                            <svg className="w-5 h-5 text-white/30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2Z" />
                            </svg>
                          </div>
                        )}
                      {/* Playing indicator */}
                      {currentTrack?.id === track.id && (
                        <div className="absolute inset-0 rounded flex items-center justify-center bg-black/60 z-20">
                          <svg
                            className="w-5 h-5 text-cyan-400 animate-pulse"
                            viewBox="0 0 24 24"
                            fill="currentColor"
                          >
                            <rect x="6" y="4" width="4" height="16" />
                            <rect x="14" y="4" width="4" height="16" />
                          </svg>
                        </div>
                      )}
                    </div>

                    {/* Track Info */}
                    <div className="flex-1 min-w-0 z-10">
                      <div className="text-sm font-medium text-white truncate">
                        {track.name}
                      </div>
                      <div className="text-[11px] text-gray-400 truncate font-mono">
                        {track.artist}
                      </div>

                      {/* Energy indicator */}
                      <div className="flex items-center gap-2 mt-2">
                        <Zap className="w-3 h-3 text-cyan-400" />
                        <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-cyan-500 rounded-full transition-all duration-300"
                            style={{ width: `${track.targetFeatures.energy * 100}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono text-cyan-400 w-10 text-right">
                          {Math.round(track.targetFeatures.energy * 100)}%
                        </span>
                      </div>
                    </div>

                    {/* AI Reason Tooltip */}
                    <div className="absolute bottom-2 left-0 right-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 text-[10px] text-gray-500 font-mono italic px-2 pb-2 z-20">
                      {track.aiReason}
                    </div>

                    {/* Remove Button */}
                    <button
                      onClick={() => handleRemove(index, track)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 p-1.5 rounded hover:bg-white/10 text-gray-500 hover:text-cyan-400 z-20"
                      disabled={isLoadingReplenish && replenishIndex === index}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Curve Step Indicator */}
                  <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-cyan-500/30 via-transparent to-cyan-500/30" />
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Empty state for remaining slots */}
        {queue.length < 5 && (
          <>
            {Array.from({ length: 5 - queue.length }, (_, i) => (
              <div
                key={`empty-${i}`}
                className="p-4 bg-white/3 backdrop-blur-xl border border-white/5 rounded-lg"
              >
                <div className="flex items-center gap-3 text-white/10">
                  <div className="w-12 h-12 rounded bg-white/5" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-1/2 bg-white/5 rounded" />
                    <div className="h-3 w-1/3 bg-white/5 rounded" />
                  </div>
                </div>
              </div>
            ))}
          </>
        )}
      </div>

      {/* Loading indicator at bottom */}
      {isLoadingReplenish && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-4 text-center bg-white/5 border border-cyan-500/20 rounded-lg z-10"
        >
          <div className="flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 text-cyan-400 animate-spin" />
            <span className="text-sm font-mono text-cyan-400">
              FETCHING REPLACEMENT FROM DEEPSEEK...
            </span>
          </div>
        </motion.div>
      )}
    </div>
  );
}
