import React from 'react';
import { motion } from 'framer-motion';

export const DreadmazeLogo: React.FC<{ compact?: boolean; showTagline?: boolean }> = ({
  compact = false,
  showTagline = false,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 1.25, ease: 'easeOut' }}
      className="relative inline-block select-none"
    >
      <div className="relative z-10">
        <div className="relative inline-block">
          <h1
            className={`font-display font-black uppercase leading-none bg-gradient-to-b from-[#E5DFD3] via-[#B89B65] to-[#77777D] bg-clip-text text-transparent drop-shadow-[0_6px_18px_rgba(0,0,0,0.85)] ${
              compact
                ? 'text-2xl sm:text-3xl tracking-[0.2em]'
                : 'text-4xl sm:text-6xl xl:text-7xl tracking-[0.18em]'
            }`}
            style={{
              WebkitTextStroke: compact
                ? '0.35px rgba(74, 59, 48, 0.55)'
                : '0.65px rgba(74, 59, 48, 0.65)',
            }}
          >
            DREADMAZE
          </h1>

          {/* Subtle Distressed Stone Scratches & Cracks */}
          <svg
            aria-hidden="true"
            viewBox="0 0 600 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-45 mix-blend-multiply"
          >
            <path
              d="M36 16 L58 46 L48 70 M170 12 L185 44 L176 84 M314 22 L298 56 L316 86 M452 14 L468 48 L454 78 M546 22 L528 60"
              stroke="#080809"
              strokeWidth="1.9"
              fill="none"
              strokeLinecap="round"
            />
            <path
              d="M98 72 L134 38 M236 66 L262 32 M386 75 L418 44"
              stroke="#4A3B30"
              strokeWidth="1.2"
              fill="none"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Deep Crimson Subtitle */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.0, delay: 0.35 }}
          className="mt-3 flex items-center gap-3"
        >
          <span className="h-[1px] w-10 bg-gradient-to-r from-[#A11220] to-[#650810]" />
          <p
            className={`font-display font-bold uppercase text-[#A11220] ${
              compact
                ? 'text-xs tracking-[0.42em]'
                : 'text-sm sm:text-lg xl:text-xl tracking-[0.58em]'
            }`}
          >
            NO WAY OUT
          </p>
        </motion.div>

        {showTagline && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.0, delay: 0.6 }}
            className="mt-4 max-w-md text-xs sm:text-sm italic tracking-wide text-[#E5DFD3]/70"
          >
            &ldquo;Every turn is a choice. Every sound is a warning.&rdquo;
          </motion.p>
        )}
      </div>
    </motion.div>
  );
};
