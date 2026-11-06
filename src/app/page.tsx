"use client";

import { useSession, signIn } from "next-auth/react";
import { useState } from "react";
import { motion } from "framer-motion";
import { AudioWaveform, Sun, Moon, LogIn } from "lucide-react";
import AuthenticatedView from "@/app/AuthenticatedView";

const SPRING = { type: "spring" as const, stiffness: 360, damping: 28 };

function LoadingScreen({ canvasCls }: { canvasCls: string }) {
  return (
    <div className={`h-screen flex items-center justify-center font-mono text-xs tracking-widest ${canvasCls}`}>
      INITIALIZING VIBEWAVE STUDIO ENVIRONMENT...
    </div>
  );
}

function AuthScreen({
  canvasCls,
  cardCls,
  isDark,
  mutedText,
  accentBg,
  setTheme,
}: {
  canvasCls: string;
  cardCls: string;
  isDark: boolean;
  mutedText: string;
  accentBg: string;
  setTheme: (v: "obsidian" | "alabaster") => void;
}) {
  return (
    <div className={`h-screen flex items-center justify-center p-6 relative overflow-hidden ${canvasCls}`}>
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={SPRING}
        className={`w-full max-w-md rounded-2xl p-8 ${cardCls}`}
      >
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${isDark ? "bg-emerald-500/15 text-emerald-400" : "bg-[#FF4F00]/15 text-[#FF4F00]"}`}>
              <AudioWaveform className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-wider uppercase">
                VibeWave Studio
              </h1>
              <p className={`text-[11px] font-mono ${mutedText}`}>
                DEEPSEEK 4.1 FLASH × SPOTIFY SDK
              </p>
            </div>
          </div>
          <button
            onClick={() => setTheme(isDark ? "alabaster" : "obsidian")}
            className="p-2 rounded-lg border border-current/10 opacity-60 hover:opacity-100 transition"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <p className={`text-xs leading-relaxed mb-8 ${mutedText}`}>
          Прецизионный ИИ-куратор музыки. Анализ ДНК аккаунта, контекстная калибровка по погоде и времени суток, живой буфер на 5 треков и файловый CLI-терминал плейлистов.
        </p>

        <button
          onClick={() => signIn("spotify")}
          className={`w-full py-3 px-5 rounded-xl font-mono text-xs font-bold tracking-widest uppercase flex items-center justify-center gap-2 transition ${accentBg}`}
        >
          <LogIn className="w-4 h-4" /> Authenticate Spotify Premium
        </button>
      </motion.div>
    </div>
  );
}

export default function VibeWaveLuxuryStudio() {
  const { data: session, status } = useSession();
  const [theme, setTheme] = useState<"obsidian" | "alabaster">("obsidian");
  const isDark = theme === "obsidian";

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
    <>
      {status === "loading" ? (
        <LoadingScreen canvasCls={canvasCls} />
      ) : !session ? (
        <AuthScreen
          canvasCls={canvasCls}
          cardCls={cardCls}
          isDark={isDark}
          mutedText={mutedText}
          accentBg={accentBg}
          setTheme={setTheme}
        />
      ) : (
        <AuthenticatedView />
      )}
    </>
  );
}
