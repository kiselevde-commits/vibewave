"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import {
  Globe,
  Calendar,
  Zap,
  SlidersHorizontal,
  Activity,
  Sun,
  Moon,
  Cloud,
  Play,
} from "lucide-react";
import { motion } from "framer-motion";
import {
  WaveSliders,
  EnvironmentContext,
  UserTasteDNA,
} from "@/types/vibewave";

interface CommandCenterProps {
  onGenerate: (
    payload: {
      prompt: string;
      contextMode: boolean;
      sliders: WaveSliders;
      envContext?: EnvironmentContext;
      tasteDNA?: UserTasteDNA;
      excludedTrackIds: string[];
      skippedArtists: string[];
    }
  ) => void;
  envContext?: EnvironmentContext;
  tasteDNA?: UserTasteDNA;
  contextMode?: boolean;
  sliders?: WaveSliders;
  excludedTrackIds?: string[];
  skippedArtists?: string[];
  isLoading?: boolean;
}

export function CommandCenter({
  onGenerate,
  envContext,
  tasteDNA,
  contextMode: initialContextMode = false,
  sliders: initialSliders = { energy: 0.5, mood: 0.5, tempo: 0.5, bass: 0.5 },
  excludedTrackIds = [],
  skippedArtists = [],
  isLoading = false,
}: CommandCenterProps) {
  const [contextMode, setContextMode] = useState(initialContextMode);
  const [prompt, setPrompt] = useState("");
  const [sliders, setSliders] = useState(initialSliders);
  const [isPlaying, setIsPlaying] = useState(false);

  const { data: session } = useSession();

  useEffect(() => {
    if (initialSliders) setSliders(initialSliders);
  }, [initialSliders]);

  useEffect(() => {
    if (initialContextMode !== undefined) setContextMode(initialContextMode);
  }, [initialContextMode]);

  const handleSyncContext = useCallback(() => {
    if (envContext?.suggestedSliders) {
      setSliders(envContext.suggestedSliders);
    }
  }, [envContext]);

  const handleGenerate = useCallback(() => {
    onGenerate({
      prompt,
      contextMode,
      sliders,
      envContext: contextMode ? envContext : undefined,
      tasteDNA,
      excludedTrackIds,
      skippedArtists,
    });
  }, [
    prompt,
    contextMode,
    sliders,
    envContext,
    tasteDNA,
    excludedTrackIds,
    skippedArtists,
    onGenerate,
  ]);

  const sliderConfigs = [
    {
      key: "energy" as const,
      label: "ENERGY",
      icon: <Activity className="w-4 h-4" />,
      min: 0,
      max: 1,
      step: 0.01,
    },
    {
      key: "mood" as const,
      label: "MOOD",
      icon: <Sun className="w-4 h-4" />,
      min: 0,
      max: 1,
      step: 0.01,
    },
    {
      key: "tempo" as const,
      label: "TEMPO",
      icon: <Zap className="w-4 h-4" />,
      min: 0,
      max: 1,
      step: 0.01,
    },
    {
      key: "bass" as const,
      label: "BASS",
      icon: <Cloud className="w-4 h-4" />,
      min: 0,
      max: 1,
      step: 0.01,
    },
  ];

  const timeOfDayIcon = () => {
    if (!envContext) return <Moon className="w-4 h-4" />;
    switch (envContext.timeOfDay) {
      case "MORNING":
        return <Sun className="w-4 h-4" />;
      case "DAY":
        return <Sun className="w-4 h-4" />;
      case "EVENING":
        return <Moon className="w-4 h-4" />;
      default:
        return <Moon className="w-4 h-4" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Prompt Row */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-4">
        <div className="flex-1 relative group">
          <label className="absolute -top-3 left-2 text-[10px] font-mono text-gray-500">
            КАКОЙ ВАЙБ НУЖЕН СЕЙЧАС?
          </label>
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Например: глубокий техно-вечер с темным драйвом..."
            className="studio-input"
          />
        </div>

        <button
          onClick={() => setContextMode(!contextMode)}
          className="studio-button"
        >
          {contextMode ? (
            <Calendar className="w-4 h-4" />
          ) : (
            <Globe className="w-4 h-4" />
          )}
          <span>CONTEXT MODE</span>
        </button>

        <button
          onClick={handleGenerate}
          disabled={isLoading || !session}
          className="studio-button-primary"
        >
          {isLoading ? (
            <div className="w-4 h-4 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin" />
          ) : (
            <Play className="w-4 h-4" />
          )}
          {isLoading ? "ГЕНЕРАЦИЯ..." : "GENERATE WAVE"}
        </button>
      </div>

      {/* Contextual Initialization Engine */}
      <div className="studio-panel-strong rounded-xl relative overflow-hidden">
        <div className="absolute top-0 left-0 w-1 h-full bg-cyan-500/50" />
        <div className="flex flex-col lg:flex-row lg:items-start gap-6">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded bg-cyan-500/10 flex items-center justify-center border border-cyan-500/30">
              <Activity className="w-4 h-4 text-cyan-400" />
            </div>
            <div>
              <h3 className="text-xs font-mono text-white uppercase tracking-wider">
                CONTEXTUAL INITIALIZATION ENGINE
              </h3>
              <p className="text-[10px] text-gray-500 font-mono">
                РЕАЛЬНОЕ ВРЕМЯ • ПОГОДА • ПРАЗДНИКИ
              </p>
            </div>
          </div>

          <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-center gap-3 p-2 bg-white/5 rounded border border-white/5">
              <div className="w-6 h-6 rounded bg-cyan-500/20 flex items-center justify-center text-[10px] font-bold text-cyan-400">
                {timeOfDayIcon()}
              </div>
              <div className="flex-1">
                <div className="text-[10px] font-mono text-gray-400 uppercase">
                  ВРЕМЯ СУТОК
                </div>
                <div className="text-sm font-mono text-white">
                  {envContext?.timeOfDay || "—"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 p-2 bg-white/5 rounded border border-white/5">
              <div className="w-6 h-6 rounded bg-cyan-500/20 flex items-center justify-center text-[10px] font-bold text-cyan-400">
                <Calendar className="w-3 h-3" />
              </div>
              <div className="flex-1">
                <div className="text-[10px] font-mono text-gray-400 uppercase">
                  ДЕНЬ НЕДЕЛИ
                </div>
                <div className="text-sm font-mono text-white">
                  {envContext?.dayOfWeek || "—"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 p-2 bg-white/5 rounded border border-white/5">
              <div className="w-6 h-6 rounded bg-cyan-500/20 flex items-center justify-center text-[10px] font-bold text-cyan-400">
                <Cloud className="w-3 h-3" />
              </div>
              <div className="flex-1">
                <div className="text-[10px] font-mono text-gray-400 uppercase">
                  ПОГОДА
                </div>
                <div className="text-sm font-mono text-white">
                  {envContext?.weather?.tempC !== undefined
                    ? `${envContext.weather.tempC}°C`
                    : "—"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 p-2 bg-white/5 rounded border border-white/5">
              <div className="w-6 h-6 rounded bg-cyan-500/20 flex items-center justify-center text-[10px] font-bold text-cyan-400">
                <Zap className="w-3 h-3" />
              </div>
              <div className="flex-1">
                <div className="text-[10px] font-mono text-gray-400 uppercase">
                  СТАТУС
                </div>
                <div className="text-sm font-mono text-white">
                  {envContext?.holiday ? "ПРАЗДНИК" : envContext ? "БУДНИ" : "—"}
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={handleSyncContext}
            className="studio-button mt-4 lg:mt-0 lg:self-start"
          >
            <SlidersHorizontal className="w-3 h-3 mr-1" /> SYNC CONTEXT
          </button>
        </div>
      </div>

      {/* Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {sliderConfigs.map((config) => (
          <div key={config.key} className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono text-gray-400 uppercase">
                {config.label}
              </span>
              <span className="text-xs font-mono text-white font-bold">
                {sliders[config.key].toFixed(2)}
              </span>
            </div>
            <div className="relative h-2 bg-white/10 rounded-full overflow-hidden">
              <div
                className="absolute top-0 left-0 h-full bg-cyan-500 rounded-full transition-all duration-300 ease-out"
                style={{ width: `${sliders[config.key] * 100}%` }}
              />
              <input
                type="range"
                min={config.min}
                max={config.max}
                step={config.step}
                value={sliders[config.key]}
                onChange={(e) =>
                  setSliders((prev) => ({ ...prev, [config.key]: parseFloat(e.target.value) }))
                }
                className="studio-fader w-full h-full opacity-0 cursor-pointer accent-cyan-500 absolute inset-0"
              />
            </div>
            <div className="absolute right-0 top-0 -mt-8 flex items-center gap-1">
              {config.icon}
              <span className="text-[10px] text-gray-500 font-mono uppercase">
                {config.label}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
