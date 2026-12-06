import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

export type MiaMascotVariant = 'waving' | 'celebrating';

interface MiaMascotProps {
  variant?: MiaMascotVariant;
  className?: string;
}

const FLOWER_BODY_PATH =
  'M98.73,53.66c22.14-.39,1.85-47.02-13.53-31.08,15.38-15.94-31.94-34.55-31.54-12.41-.4-22.14-47.02-1.85-31.08,13.52C6.64,8.32-11.98,55.63,10.16,55.24c-22.14.39-1.85,47.01,13.53,31.08-15.38,15.93,31.94,34.55,31.54,12.41.4,22.14,47.02,1.85,31.09-13.53,15.93,15.38,34.55-31.93,12.41-31.54Z';

/**
 * Mía's brand mascot illustrations ('waving' for warm welcomes & guidance,
 * 'celebrating' for savings milestones, tour completion & zero-spend days).
 * Rendered as transparent-background vector art using the exact 8-lobe Mía
 * silhouette so it integrates cleanly in both Day and Night modes.
 */
export const MiaMascot: React.FC<MiaMascotProps> = ({
  variant = 'waving',
  className = 'w-32 h-32',
}) => {
  const prefersReduced = useReducedMotion();

  if (variant === 'celebrating') {
    return (
      <motion.svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 200 200"
        role="img"
        aria-label="Mía celebrando con alegría"
        className={className}
        animate={prefersReduced ? undefined : { y: [0, -3.5, 0] }}
        transition={
          prefersReduced
            ? undefined
            : {
                duration: 2.6,
                repeat: Infinity,
                ease: 'easeInOut',
              }
        }
      >
        {/* Left arm raised joyfully */}
        <motion.path
          d="M 60 66 C 47 56, 40 46, 38.5 38 C 41 34.5, 44.5 30, 42.5 28 C 40.5 26, 37.5 30, 35.8 33 C 35.5 26, 34 21.5, 32 21.5 C 29.8 21.5, 29.8 27, 30.5 31 C 29.2 25, 27.2 21.3, 25.2 21.8 C 23.2 22.3, 24.2 28, 25.5 32 C 23.5 27, 21.2 24.3, 19.5 25.3 C 17.8 26.3, 19.5 32, 21.8 36 C 19.8 32.5, 17.6 31, 16.6 32.5 C 15.5 34.3, 18.8 40.5, 23.5 46.5 C 31 58.5, 41 71, 56.5 82 Z"
          className="fill-white dark:fill-[#FDF6FD] stroke-[#2A0B2B]"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ transformBox: 'view-box', transformOrigin: '58px 74px' }}
          animate={prefersReduced ? undefined : { rotate: [0, -6, 3, -5, 0] }}
          transition={
            prefersReduced
              ? undefined
              : {
                  duration: 2.2,
                  repeat: Infinity,
                  repeatDelay: 1.2,
                  ease: 'easeInOut',
                }
          }
        />

        {/* Right arm raised joyfully */}
        <motion.path
          d="M 140 66 C 153 56, 160 46, 161.5 38 C 159 34.5, 155.5 30, 157.5 28 C 159.5 26, 162.5 30, 164.2 33 C 164.5 26, 166 21.5, 168 21.5 C 170.2 21.5, 170.2 27, 169.5 31 C 170.8 25, 172.8 21.3, 174.8 21.8 C 176.8 22.3, 175.8 28, 174.5 32 C 176.5 27, 178.8 24.3, 180.5 25.3 C 182.2 26.3, 180.5 32, 178.2 36 C 180.2 32.5, 182.4 31, 183.4 32.5 C 184.5 34.3, 181.2 40.5, 176.5 46.5 C 169 58.5, 159 71, 143.5 82 Z"
          className="fill-white dark:fill-[#FDF6FD] stroke-[#2A0B2B]"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ transformBox: 'view-box', transformOrigin: '142px 74px' }}
          animate={prefersReduced ? undefined : { rotate: [0, 6, -3, 5, 0] }}
          transition={
            prefersReduced
              ? undefined
              : {
                  duration: 2.2,
                  repeat: Infinity,
                  repeatDelay: 1.2,
                  ease: 'easeInOut',
                }
          }
        />

        {/* Left leg stepping happily forward-left */}
        <path
          d="M 77 128 L 68.5 168 C 64.5 169.5, 60 171, 59.5 173.2 C 59.2 174.5, 60.5 175.2, 62 175.5 L 81 180.5 L 93 130 Z"
          className="fill-white dark:fill-[#FDF6FD] stroke-[#2A0B2B]"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Right leg kicked happily back-right mid-jump */}
        <path
          d="M 107 130 C 110 147, 113 159, 119 162.5 C 125.5 166, 134 161, 145.5 153 C 148 156, 150.5 159.5, 152.2 159.2 C 154 158.8, 153.2 155, 151.5 151.5 L 146 141.5 C 138 146.5, 131 149, 127 147.5 C 124 146.2, 123 139, 121.5 129 Z"
          className="fill-white dark:fill-[#FDF6FD] stroke-[#2A0B2B]"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Soft Pink 8-Lobe Mía Flower Body */}
        <g transform="translate(46, 29) scale(0.99)">
          <path
            className="fill-[#F5A0F0] dark:fill-[#F5A8F1]"
            d={FLOWER_BODY_PATH}
          />
        </g>

        {/* Happy Arched Eyes + Joyful Open Smile */}
        <path
          d="M 87.5 63.5 Q 91.5 58 95.5 63.5"
          fill="none"
          stroke="#2A0B2B"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M 104.5 63.5 Q 108.5 58 112.5 63.5"
          fill="none"
          stroke="#2A0B2B"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M 94.2 68.5 L 105.8 68.5 C 105.8 76.2, 94.2 76.2, 94.2 68.5 Z"
          fill="none"
          stroke="#2A0B2B"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
      </motion.svg>
    );
  }

  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 200 200"
      role="img"
      aria-label="Mía saludando con la mano"
      className={className}
      animate={prefersReduced ? undefined : { y: [0, -2.5, 0] }}
      transition={
        prefersReduced
          ? undefined
          : {
              duration: 3.6,
              repeat: Infinity,
              ease: 'easeInOut',
            }
      }
    >
      {/* Left arm (hanging relaxed on viewer's left) */}
      <path
        d="M 52 75 C 34 89, 28 112, 27 137 C 26.5 142, 30.5 144, 31.8 139.5 L 33.2 135.5 C 32.8 142.5, 36.8 145.5, 38.2 140 L 39 135.5 C 39.2 141.5, 43.2 143, 44 137.5 L 44 132.5 C 45.2 136.5, 49.2 136, 48.2 130.5 C 46.8 124.5, 43.2 121.5, 42.5 117 C 41.5 107, 45 96, 56 87 Z"
        className="fill-white dark:fill-[#FDF6FD] stroke-[#2A0B2B]"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Right arm (waving hello high on viewer's right) */}
      <motion.path
        d="M 136 66 C 149 56, 155 46, 156.5 39 C 154 35.5, 150.5 30.5, 152.5 28.5 C 154.5 26.5, 157.5 30.5, 159.2 33.5 C 159.5 26.5, 161 22, 163 22 C 165.2 22, 165.2 27.5, 164.5 31.5 C 165.8 25.5, 167.8 21.8, 169.8 22.3 C 171.8 22.8, 170.8 28.5, 169.5 32.5 C 171.5 27.5, 173.8 24.8, 175.5 25.8 C 177.2 26.8, 175.5 32.5, 173.2 36.5 C 175.2 33, 177.4 31.5, 178.4 33 C 179.5 34.8, 176.2 41, 171.5 47 C 164 58.5, 154.5 70.5, 139 81 Z"
        className="fill-white dark:fill-[#FDF6FD] stroke-[#2A0B2B]"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ transformBox: 'view-box', transformOrigin: '138px 74px' }}
        animate={prefersReduced ? undefined : { rotate: [0, 9, -5, 8, 0] }}
        transition={
          prefersReduced
            ? undefined
            : {
                duration: 1.5,
                delay: 0.4,
                repeat: Infinity,
                repeatDelay: 2.8,
                ease: 'easeInOut',
              }
        }
      />

      {/* Left standing leg */}
      <path
        d="M 72.5 127 L 70.5 171.5 C 67.5 173.5, 64 175.5, 64 177.5 C 64 178.5, 65 179, 66.5 179 L 85.5 179 L 87.5 127 Z"
        className="fill-white dark:fill-[#FDF6FD] stroke-[#2A0B2B]"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Right standing leg */}
      <path
        d="M 99.5 127 L 101.5 179 L 120.5 179 C 122 179, 123 178.5, 123 177.5 C 123 175.5, 119.5 173.5, 116.5 171.5 L 114.5 127 Z"
        className="fill-white dark:fill-[#FDF6FD] stroke-[#2A0B2B]"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Soft Pink 8-Lobe Mía Flower Body */}
      <g transform="translate(40, 29) scale(0.985)">
        <path
          className="fill-[#F5A0F0] dark:fill-[#F5A8F1]"
          d={FLOWER_BODY_PATH}
        />
      </g>

      {/* Friendly Minimal Face: two tiny vertical eyes + gentle smile */}
      <line
        x1="87.5"
        y1="61"
        x2="87.5"
        y2="65.5"
        stroke="#2A0B2B"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <line
        x1="99.5"
        y1="61"
        x2="99.5"
        y2="65.5"
        stroke="#2A0B2B"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M 88.2 70 Q 93.5 74.8 98.8 70"
        fill="none"
        stroke="#2A0B2B"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </motion.svg>
  );
};
