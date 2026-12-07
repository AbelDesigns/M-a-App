import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  type Transition,
  type Variants,
} from 'motion/react';
import { formatMoney } from '../utils/budget';

export const PrivacyContext = createContext<boolean>(false);

export function usePrivacyMode(): boolean {
  return useContext(PrivacyContext);
}

export function maskAmountText(formatted: string, hidden: boolean): string {
  if (!hidden) return formatted;
  if (formatted.includes('Bs.')) return 'Bs. ••••';
  return '$••••';
}

/**
 * Shared motion tokens for Mía — calm, tactile, and 60fps-fluid.
 * All transitions stay quick (160ms–420ms) so the app feels lighter and faster.
 */
export const EASE_FLUID: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const SPRING_SNAPPY: Transition = {
  type: 'spring',
  stiffness: 480,
  damping: 34,
  mass: 0.75,
};

export const SPRING_SMOOTH: Transition = {
  type: 'spring',
  stiffness: 360,
  damping: 32,
  mass: 0.85,
};

export const SPRING_GENTLE: Transition = {
  type: 'spring',
  stiffness: 280,
  damping: 22,
};

export const TAP_SCALE = { scale: 0.96 };
export const TAP_SUBTLE = { scale: 0.985 };
export const TAP_ICON = { scale: 0.9 };

export const staggerContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.015,
    },
  },
};

export const staggerItemVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.28,
      ease: EASE_FLUID,
    },
  },
};

interface AnimatedMoneyProps {
  value: number;
  formatter?: (value: number) => string;
  className?: string;
  'data-testid'?: string;
}

/**
 * Smoothly rolls financial figures when values change (adding/deleting expenses,
 * adjusting savings or switching periods) while rendering exact initial values
 * immediately on mount.
 */
export const AnimatedMoney: React.FC<AnimatedMoneyProps> = ({
  value,
  formatter = formatMoney,
  className,
  'data-testid': testId,
}) => {
  const prefersReduced = useReducedMotion();
  const isPrivate = usePrivacyMode();
  const motionVal = useMotionValue(value);
  const springVal = useSpring(motionVal, {
    stiffness: 260,
    damping: 32,
    mass: 0.65,
  });
  const [display, setDisplay] = useState(() => formatter(value));
  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      motionVal.jump(value);
      setDisplay(formatter(value));
      return;
    }

    if (prefersReduced) {
      motionVal.jump(value);
      setDisplay(formatter(value));
      return;
    }

    motionVal.set(value);
  }, [value, prefersReduced, motionVal, formatter]);

  useEffect(() => {
    if (prefersReduced) return;
    const unsubscribe = springVal.on('change', (latest) => {
      if (Math.abs(latest - value) < 0.005) {
        setDisplay(formatter(value));
      } else {
        const safeLatest = value >= 0 ? Math.max(0, latest) : latest;
        setDisplay(formatter(safeLatest));
      }
    });
    return unsubscribe;
  }, [springVal, value, formatter, prefersReduced]);

  return (
    <span data-testid={testId} className={className}>
      {isPrivate ? maskAmountText(display, true) : display}
    </span>
  );
};

interface CollapsiblePanelProps {
  open: boolean;
  children: React.ReactNode;
  className?: string;
}

/**
 * Smooth height + opacity accordion for inline editors and confirmation panels.
 */
export const CollapsiblePanel: React.FC<CollapsiblePanelProps> = ({
  open,
  children,
  className,
}) => {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          key="collapsible-panel"
          initial={{ height: 0, opacity: 0 }}
          animate={{
            height: 'auto',
            opacity: 1,
            transition: {
              height: { duration: 0.24, ease: EASE_FLUID },
              opacity: { duration: 0.2, delay: 0.04 },
            },
          }}
          exit={{
            height: 0,
            opacity: 0,
            transition: {
              height: { duration: 0.2, ease: EASE_FLUID },
              opacity: { duration: 0.14 },
            },
          }}
          className={`overflow-hidden ${className ?? ''}`}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface FeedbackBannerProps {
  message: string | null;
  role?: 'alert' | 'status';
  className?: string;
  children?: React.ReactNode;
}

/**
 * Animated feedback banner with subtle pop/shake for form alerts and save toasts.
 */
export const FeedbackBanner: React.FC<FeedbackBannerProps> = ({
  message,
  role = 'alert',
  className,
  children,
}) => {
  const isAlert = role === 'alert';
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.div
          key={message}
          role={role}
          initial={isAlert ? { opacity: 0, y: -4, x: 0 } : { opacity: 0, y: 4, scale: 0.98 }}
          animate={
            isAlert
              ? {
                  opacity: 1,
                  y: 0,
                  x: [0, -4, 4, -2, 0],
                  transition: {
                    opacity: { duration: 0.18 },
                    y: { duration: 0.18, ease: EASE_FLUID },
                    x: { duration: 0.32, ease: 'easeInOut' },
                  },
                }
              : {
                  opacity: 1,
                  y: 0,
                  scale: 1,
                  transition: { duration: 0.22, ease: EASE_FLUID },
                }
          }
          exit={{
            opacity: 0,
            y: -4,
            transition: { duration: 0.15, ease: EASE_FLUID },
          }}
          className={className}
        >
          {children ?? message}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
