'use client';

import React, { useEffect, useRef } from 'react';
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  BarController,
  BarElement,
  DoughnutController,
  ArcElement,
  CategoryScale,
  LinearScale,
  Filler,
  Tooltip,
  type ChartConfiguration,
  type ChartData,
  type ChartOptions,
  type ChartType,
  type Plugin,
  type ScriptableContext,
} from 'chart.js';
import { cn, formatINR } from '@/lib/utils';

Chart.register(
  LineController,
  LineElement,
  PointElement,
  BarController,
  BarElement,
  DoughnutController,
  ArcElement,
  CategoryScale,
  LinearScale,
  Filler,
  Tooltip,
);

const obsidianCrosshairPlugin: Plugin = {
  id: 'obsidianCrosshair',
  beforeDatasetsDraw(chart) {
    const active = chart.tooltip?.getActiveElements?.();
    if (!active || active.length === 0) return;
    if ((chart.config as ChartConfiguration).type === 'doughnut') return;

    const { ctx, chartArea } = chart;
    if (!chartArea) return;
    const x = active[0].element?.x;
    if (typeof x !== 'number') return;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, chartArea.top);
    ctx.lineTo(x, chartArea.bottom);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.restore();
  },
};

Chart.register(obsidianCrosshairPlugin);

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(16, 185, 129, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Returns a Chart.js scriptable fill that scales accurately across container resizes.
 */
export function createVerticalAreaGradient(
  hexColor: string,
  topOpacity = 0.28,
  bottomOpacity = 0.01,
) {
  return (context: ScriptableContext<'line'>) => {
    const { ctx, chartArea } = context.chart;
    if (!chartArea) return hexToRgba(hexColor, topOpacity * 0.5);
    const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
    gradient.addColorStop(0, hexToRgba(hexColor, topOpacity));
    gradient.addColorStop(1, hexToRgba(hexColor, bottomOpacity));
    return gradient;
  };
}

export function formatChartYAxisINR(value: number | string): string {
  const n = Number(value);
  if (!Number.isFinite(n) || n === 0) return '₹0';
  if (Math.abs(n) >= 100000) return `₹${(n / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  if (Math.abs(n) >= 1000) return `₹${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k`;
  return `₹${Math.round(n)}`;
}

export function buildObsidianCartesianOptions<T extends 'line' | 'bar'>(
  overrides?: ChartOptions<T>,
): ChartOptions<T> {
  const base: ChartOptions<'line' | 'bar'> = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: 'index',
      intersect: false,
    },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: 'rgba(13, 13, 18, 0.96)',
        borderColor: 'rgba(255, 255, 255, 0.14)',
        borderWidth: 1,
        cornerRadius: 10,
        padding: { top: 9, right: 12, bottom: 9, left: 12 },
        titleColor: '#F5F5F7',
        bodyColor: '#D4D4D8',
        footerColor: '#FBBF24',
        titleFont: { size: 12, weight: 600, family: 'Inter, system-ui, sans-serif' },
        bodyFont: { size: 12, weight: 500, family: 'Inter, system-ui, sans-serif' },
        footerFont: { size: 11, weight: 600, family: 'Inter, system-ui, sans-serif' },
        boxWidth: 8,
        boxHeight: 8,
        boxPadding: 5,
        usePointStyle: true,
        displayColors: true,
        callbacks: {
          label(ctx) {
            const name = ctx.dataset.label || 'Amount';
            const val = Number(ctx.parsed.y ?? 0);
            return ` ${name}: ${formatINR(val)}`;
          },
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        border: { display: false },
        ticks: {
          color: '#71717A',
          font: { size: 11, family: 'Inter, system-ui, sans-serif' },
          maxRotation: 0,
          autoSkip: true,
          maxTicksLimit: 7,
        },
      },
      y: {
        min: 0,
        beginAtZero: true,
        border: { display: false },
        grid: {
          color: 'rgba(255, 255, 255, 0.06)',
        },
        ticks: {
          color: '#71717A',
          font: { size: 11, family: 'JetBrains Mono, Inter, monospace' },
          padding: 6,
          maxTicksLimit: 5,
          callback: (value) => formatChartYAxisINR(value),
        },
      },
    },
  };

  if (!overrides) return base as ChartOptions<T>;

  return {
    ...base,
    ...overrides,
    plugins: {
      ...base.plugins,
      ...overrides.plugins,
      tooltip: {
        ...base.plugins?.tooltip,
        ...overrides.plugins?.tooltip,
      },
    },
    scales: {
      x: {
        ...base.scales?.x,
        ...(overrides.scales as ChartOptions<'line'>['scales'])?.x,
      },
      y: {
        ...base.scales?.y,
        ...(overrides.scales as ChartOptions<'line'>['scales'])?.y,
      },
    },
  } as ChartOptions<T>;
}

export interface OwinoChartProps<TType extends ChartType = ChartType> {
  type: TType;
  data: ChartData<TType>;
  options?: ChartOptions<TType>;
  ariaLabel: string;
  className?: string;
}

export default function OwinoChart<TType extends ChartType>({
  type,
  data,
  options,
  ariaLabel,
  className,
}: OwinoChartProps<TType>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart<TType> | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const mergedOptions: ChartOptions<TType> = {
      ...options,
      animation: prefersReducedMotion
        ? false
        : options?.animation ?? { duration: 280, easing: 'easeOutQuart' },
    } as ChartOptions<TType>;

    const existing = chartRef.current;
    if (existing && (existing.config as ChartConfiguration).type === type) {
      existing.data = data;
      existing.options = mergedOptions as ChartConfiguration<TType>['options'] & object;
      existing.update(prefersReducedMotion ? 'none' : undefined);
      return;
    }

    if (existing) {
      existing.destroy();
      chartRef.current = null;
    }

    const config: ChartConfiguration<TType> = {
      type,
      data,
      options: mergedOptions,
    };

    chartRef.current = new Chart(canvas, config);
  }, [type, data, options]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;

    const observer = new ResizeObserver(() => {
      chartRef.current?.resize();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, []);

  return (
    <div ref={containerRef} className={cn('relative w-full h-full min-h-[160px]', className)}>
      <canvas ref={canvasRef} role="img" aria-label={ariaLabel} className="block h-full w-full" />
    </div>
  );
}
