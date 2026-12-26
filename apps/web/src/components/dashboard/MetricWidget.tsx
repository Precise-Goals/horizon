import React from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '../../lib/utils';

interface MetricWidgetProps {
  title:      string;
  value:      string | number;
  trend?:     string;
  isPositive?: boolean;
  icon?:      React.ReactNode;
  subtitle?:  string;
  badge?:     string;
  className?: string;
}

/**
 * MetricWidget: Tactile porcelain KPI bento card with an optional trend.
 * Cream background, ink black numbers, cobalt blue accents.
 */
export const MetricWidget: React.FC<MetricWidgetProps> = ({
  title,
  value,
  trend,
  isPositive = true,
  icon,
  subtitle,
  badge,
  className,
}) => {
  return (
    <motion.article
      whileHover={{ y: -2, transition: { duration: 0.18 } }}
      className={cn(
        'horizon-metric-widget skeuo-card rounded-[2rem] sm:rounded-[2.25rem] p-5 flex flex-col justify-between gap-4 overflow-hidden',
        className
      )}
      aria-label={`Metric: ${title}`}
    >
      {/* Top row: title + icon */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-label text-[#555555] font-semibold mb-0.5">{title}</p>
          {badge && (
            <span className="horizon-badge text-[#0047AB] bg-[#EBF1FA] border-[#0047AB]/20 mt-1">
              {badge}
            </span>
          )}
        </div>
        {icon && (
          <div className="p-2 rounded-xl bg-[#F4EBE0] border border-[rgba(26,26,26,0.1)] text-[#0047AB] shadow-[inset_0_1px_2px_rgba(26,26,26,0.06),0_1px_0_#FFFFFF] flex-shrink-0">
            {icon}
          </div>
        )}
      </div>

      {/* Value */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div
          className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#1A1A1A] font-mono leading-none tabular-nums"
          aria-live="polite"
        >
          {value}
        </div>
      </div>

      {/* Footer: trend + subtitle */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[rgba(26,26,26,0.08)] text-xs">
        {trend ? (
          <div
            className={cn(
              'inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-md border shadow-[inset_0_1px_1px_rgba(0,0,0,0.04)]',
              isPositive
                ? 'text-[#0B7A45] bg-[#EBF7EE] border-[#0B7A45]/25'
                : 'text-[#DC2626] bg-[#FDF2F2] border-[#DC2626]/25'
            )}
          >
            {isPositive
              ? <TrendingUp  className="w-3.5 h-3.5" aria-hidden="true" />
              : <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
            }
            {trend}
          </div>
        ) : (
          <span className="text-[#666666] font-mono font-medium">{subtitle || 'Live'}</span>
        )}

        {subtitle && trend && (
          <span className="text-[#666666] font-medium">{subtitle}</span>
        )}
      </div>
    </motion.article>
  );
};
