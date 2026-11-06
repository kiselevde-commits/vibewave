"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useAnimation } from "framer-motion";
import { Activity, Speaker, Volume2, VolumeX } from "lucide-react";

interface WaveformVisualizerProps {
  isPlaying?: boolean;
  energy?: number;
  tempo?: number;
  width?: number;
  height?: number;
}

const BAR_COUNT = 32;
const BAR_WIDTH = 4;
const BAR_GAP = 2;

function interpolate(
  value: number,
  inMin: number,
  inMax: number,
  outMin: number,
  outMax: number
): number {
  return ((value - inMin) * (outMax - outMin)) / (inMax - inMin) + outMin;
}

export function WaveformVisualizer({
  isPlaying = false,
  energy = 0.5,
  tempo = 0.5,
  width = 600,
  height = 120,
}: WaveformVisualizerProps) {
  const [barHeights, setBarHeights] = useState<number[]>(
    Array(BAR_COUNT).fill(0.2)
  );
  const [waveOffset, setWaveOffset] = useState(0);
  const animation = useAnimation();
  const frameRef = useRef<number>();
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const dataArrayRef = useRef<Uint8Array | null>(null);

  useEffect(() => {
    if (!isPlaying) return;

    const setupAudio = async () => {
      try {
        const AudioContext =
          window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioContext) return;

        audioCtxRef.current = new AudioContext();
        const source = audioCtxRef.current.createOscillator();
        analyserRef.current = audioCtxRef.current.createAnalyser();
        analyserRef.current.fftSize = 64;
        source.connect(analyserRef.current);
        analyserRef.current.connect(audioCtxRef.current.destination);

        const bufferLength = analyserRef.current.frequencyBinCount;
        dataArrayRef.current = new Uint8Array(bufferLength);

        source.frequency.setValueAtTime(
          220 + tempo * 400,
          audioCtxRef.current.currentTime
        );
        source.type = "sine";
        source.start();
      } catch (e) {
        console.warn("Web Audio API not available, using simulation", e);
      }
    };

    setupAudio();

    return () => {
      if (audioCtxRef.current) {
        audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
    };
  }, [isPlaying, tempo]);

  useEffect(() => {
    if (!isPlaying) return;

    const animate = () => {
      const time = Date.now() / 1000;

      // Calculate frequency and amplitude from energy and tempo
      const frequency = interpolate(energy, 0, 1, 1, 8); // waves per second
      const amplitude = interpolate(energy, 0, 1, 0.15, 1); // height multiplier
      const speed = interpolate(tempo, 0, 1, 0.5, 4); // animation speed

      setWaveOffset((prev) => prev + speed * 0.1);

      // Generate wave heights using sine superposition
      const newHeights = Array.from({ length: BAR_COUNT }, (_, i) => {
        const x = i / BAR_COUNT;
        const wave1 = Math.sin(time * frequency + x * Math.PI * 4) * amplitude;
        const wave2 = Math.sin(time * frequency * 1.7 + x * Math.PI * 2 + 1) * amplitude * 0.6;
        const wave3 = Math.sin(time * frequency * 0.5 + x * Math.PI * 6 + 2) * amplitude * 0.3;

        const combined = wave1 + wave2 + wave3;
        // Normalize to 0-1 range with energy boost
        const normalized = Math.max(0, Math.min(1, (combined + 1) / 2));
        const tempoBoost = 0.1 + tempo * 0.3;

        return Math.max(0.1, Math.min(1, normalized * 0.8 + tempoBoost));
      });

      setBarHeights(newHeights);

      frameRef.current = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, [isPlaying, energy, tempo]);

  const centerY = height / 2;

  return (
    <div className="studio-panel rounded-xl relative overflow-hidden flex items-center justify-center w-full h-full p-4">
      {/* Decorative grid */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1a1a1a_1px,transparent_1px),linear-gradient(to_bottom,#1a1a1a_1px,transparent_1px)] bg-size-[20px_20px] opacity-10 pointer-events-none" />

      <div className="relative w-full h-full flex items-center justify-center z-10">
        <svg
          width={width}
          height={height}
          className="block"
          style={{ overflow: "visible" }}
        >
          <defs>
            <linearGradient id="waveGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#22c55e" stopOpacity={0.8} />
              <stop offset="50%" stopColor="#06b6d4" stopOpacity={1} />
              <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0.8} />
            </linearGradient>
            <filter id="waveGlow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3" result="coloredBlur" />
              <feMerge>
                <feMergeNode in="coloredBlur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Waveform path */}
          <path
            d={`
              M 0 ${centerY}
              ${Array.from({ length: BAR_COUNT }, (_, i) => {
                const x = (i / (BAR_COUNT - 1)) * width;
                const h = barHeights[i] * height * 0.4;
                const y = centerY - h;
                return i === 0 ? `L ${x} ${y}` : `L ${x} ${y}`;
              }).join(" ")}
              L ${width} ${centerY}
              L ${width} ${height}
              L 0 ${height}
              Z
            `}
            fill="url(#waveGradient)"
            filter="url(#waveGlow)"
            className="transition-all duration-100 ease-linear"
          />

          {/* Center line */}
          <line
            x1="0"
            y1={centerY}
            x2={width}
            y2={centerY}
            stroke="white"
            strokeOpacity={0.1}
            strokeWidth={1}
            className="transition-all duration-100 ease-linear"
          />

          {/* Bar peaks */}
          {barHeights.map((h, i) => {
            const x = (i / (BAR_COUNT - 1)) * width;
            const barH = h * height * 0.5;
            return (
              <motion.line
                key={i}
                x1={x}
                y1={centerY - barH}
                x2={x}
                y2={centerY + barH}
                stroke="#06b6d4"
                strokeOpacity={0.6}
                strokeWidth={2}
                animate={{ y: [centerY - barH, centerY + barH] }}
                transition={{
                  duration: 0.1,
                  repeat: Infinity,
                  repeatType: "reverse",
                  ease: "linear",
                }}
              />
            );
          })}
        </svg>

        {/* Telemetry overlay */}
        <div className="absolute bottom-4 left-4 right-4 flex justify-between items-end pointer-events-none z-20">
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-mono text-gray-500 uppercase tracking-wider">ENERGY</span>
            <span className="text-xs font-mono text-white">
              {(energy * 100).toFixed(0)}%
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-mono text-gray-500 uppercase tracking-wider">VALENCE</span>
            <span className="text-xs font-mono text-white">
              {Math.round(energy * 100)}%
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-[10px] font-mono text-gray-500 uppercase tracking-wider">BPM</span>
            <span className="text-xs font-mono text-white">
              {Math.round(60 + tempo * 120)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
