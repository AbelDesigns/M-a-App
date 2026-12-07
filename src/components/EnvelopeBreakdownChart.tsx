import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import miaCalmImg from '../illustrations/mia-calm.png';
import { ExpenseBreakdownItem } from '../types/budget';
import { formatMoney } from '../utils/budget';
import {
  EASE_FLUID,
  SPRING_SNAPPY,
  TAP_SUBTLE,
  maskAmountText,
  usePrivacyMode,
} from './MotionPrimitives';

interface EnvelopeBreakdownChartProps {
  items: ExpenseBreakdownItem[];
  totalSpent: number;
  periodLabel: string;
  darkMode: boolean;
}

const LIGHT_SLICE_COLORS = [
  '#EE9AF0',
  '#8F3C8E',
  '#C981D6',
  '#350D36',
  '#F5C4F4',
  '#A85BA8',
  '#DCACE2',
];

const DARK_SLICE_COLORS = [
  '#F3A6F4',
  '#C981D6',
  '#E08CE4',
  '#9A5BA8',
  '#F7CBF6',
  '#B66DBC',
  '#DCACE2',
];

export const EnvelopeBreakdownChart: React.FC<EnvelopeBreakdownChartProps> = React.memo(({
  items,
  totalSpent,
  periodLabel,
  darkMode,
}) => {
  const [activeId, setActiveId] = useState<string | null>(null);
  const prefersReduced = useReducedMotion();
  const isPrivate = usePrivacyMode();
  const palette = darkMode ? DARK_SLICE_COLORS : LIGHT_SLICE_COLORS;

  const activeItem = items.find((item) => item.id === activeId) || null;

  if (items.length === 0 || totalSpent <= 0) {
    return (
      <div className="py-4 text-center space-y-2">
        <motion.img
          src={miaCalmImg}
          alt="Mía tranquila tomando un café"
          animate={
            prefersReduced
              ? undefined
              : { y: [0, -3, 0], rotate: [-1.4, 1.4, -1.4] }
          }
          whileTap={prefersReduced ? undefined : { scale: 0.92, rotate: 4 }}
          transition={
            prefersReduced
              ? undefined
              : { duration: 3.8, repeat: Infinity, ease: 'easeInOut' }
          }
          className="w-20 h-20 object-contain mx-auto select-none cursor-pointer"
        />
        <p className="text-sm font-medium text-[#6B546C] dark:text-[#BBA7BC]">
          Sin gastos en {periodLabel.toLowerCase()}.
        </p>
        <p className="text-xs text-[#8C778D] dark:text-[#9E8A9F]">
          Cuando anotes gastos verás aquí en qué se distribuye tu dinero.
        </p>
      </div>
    );
  }

  return (
    <div data-testid="envelope-breakdown-chart" className="space-y-4">
      {/* Recharts Donut Chart */}
      <div className="relative h-[210px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={items}
              dataKey="spent"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={62}
              outerRadius={92}
              paddingAngle={items.length > 1 ? 3 : 0}
              cornerRadius={8}
              stroke="none"
              isAnimationActive={!prefersReduced}
              animationDuration={460}
              animationEasing="ease-out"
              onClick={(_, index) => {
                const clicked = items[index];
                if (!clicked) return;
                setActiveId((prev) => (prev === clicked.id ? null : clicked.id));
              }}
            >
              {items.map((item, idx) => {
                const dimmed = activeId !== null && activeId !== item.id;
                return (
                  <Cell
                    key={item.id}
                    fill={palette[idx % palette.length]}
                    fillOpacity={dimmed ? 0.32 : 1}
                    className="cursor-pointer transition-opacity duration-200"
                  />
                );
              })}
            </Pie>
            <Tooltip
              formatter={(value: unknown, _name: unknown, entry: { payload?: ExpenseBreakdownItem }) => {
                const amount = typeof value === 'number' ? value : Number(value) || 0;
                const pct = entry?.payload?.percent ?? 0;
                return [
                  `${maskAmountText(formatMoney(amount), isPrivate)} (${pct}%)`,
                  entry?.payload?.name || '',
                ];
              }}
              contentStyle={{
                borderRadius: '16px',
                border: darkMode ? '1px solid #3B2E42' : '1px solid #EFE4EE',
                backgroundColor: darkMode ? '#241C28' : '#FFFFFF',
                color: darkMode ? '#F6EFF6' : '#350D36',
                fontSize: '12px',
                fontWeight: 600,
                boxShadow: '0 8px 24px -8px rgba(53, 13, 54, 0.16)',
              }}
              itemStyle={{
                color: darkMode ? '#F6EFF6' : '#350D36',
              }}
            />
          </PieChart>
        </ResponsiveContainer>

        {/* Centered Donut Readout */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeItem ? activeItem.id : 'total'}
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={{ duration: 0.16, ease: EASE_FLUID }}
              className="flex flex-col items-center"
            >
              <span className="text-[11px] font-medium text-[#7A617B] dark:text-[#BBA7BC] truncate max-w-[116px]">
                {activeItem ? activeItem.name : 'Total gastado'}
              </span>
              <span className="font-display text-xl font-bold tabular-nums text-[#350D36] dark:text-[#F8F0F8]">
                {activeItem
                  ? `${activeItem.percent}%`
                  : maskAmountText(formatMoney(totalSpent), isPrivate)}
              </span>
              {activeItem && (
                <span className="text-[11px] font-semibold tabular-nums text-[#7A617B] dark:text-[#CFAFCE]">
                  {maskAmountText(formatMoney(activeItem.spent), isPrivate)}
                </span>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Accessible Interactive Percentage Breakdown List */}
      <ul className="space-y-2.5">
        {items.map((item, idx) => {
          const color = palette[idx % palette.length];
          const isSelected = activeId === item.id;
          return (
            <li key={item.id}>
              <motion.button
                type="button"
                whileTap={TAP_SUBTLE}
                transition={SPRING_SNAPPY}
                onClick={() =>
                  setActiveId((prev) => (prev === item.id ? null : item.id))
                }
                aria-pressed={isSelected}
                className={`w-full text-left rounded-2xl px-3 py-2 space-y-1.5 cursor-pointer transition-colors duration-200 ${
                  isSelected
                    ? 'bg-[#FCF2FB] dark:bg-[#2B1F2E]'
                    : 'hover:bg-[#FAF6F9] dark:hover:bg-[#271F2B]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="flex items-center gap-2 min-w-0">
                    <motion.span
                      aria-hidden="true"
                      animate={{ scale: isSelected ? 1.2 : 1 }}
                      transition={SPRING_SNAPPY}
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: color }}
                    />
                    <span className="font-semibold text-[#2F1030] dark:text-[#F6EFF6] truncate">
                      {item.name}
                    </span>
                  </span>
                  <span className="font-bold tabular-nums text-[#350D36] dark:text-[#F6EFF6] whitespace-nowrap">
                    {maskAmountText(formatMoney(item.spent), isPrivate)}{' '}
                    <span className="text-xs font-semibold text-[#7A617B] dark:text-[#C5B4C6]">
                      ({item.percent}%)
                    </span>
                  </span>
                </div>

                <div className="h-2 w-full rounded-full bg-[#F3ECF3] dark:bg-[#2F2434] overflow-hidden">
                  <motion.div
                    className="h-full rounded-full"
                    initial={{ width: 0 }}
                    animate={{ width: `${item.percent}%` }}
                    transition={{
                      duration: 0.48,
                      delay: idx * 0.04,
                      ease: EASE_FLUID,
                    }}
                    style={{ backgroundColor: color }}
                  />
                </div>
              </motion.button>
            </li>
          );
        })}
      </ul>
    </div>
  );
});
