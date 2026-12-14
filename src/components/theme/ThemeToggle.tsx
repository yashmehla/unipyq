'use client';

import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme, type ThemeMode } from './ThemeProvider';

const MODE_LABELS: Record<ThemeMode, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
};

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { mode, resolved, cycleMode } = useTheme();

  const Icon = mode === 'system' ? Monitor : resolved === 'dark' ? Moon : Sun;

  return (
    <button
      type="button"
      onClick={cycleMode}
      title={`Theme: ${MODE_LABELS[mode]} (click to switch)`}
      aria-label={`Theme: ${MODE_LABELS[mode]}. Click to switch theme`}
      className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white/90 px-2.5 py-2 text-xs font-medium text-neutral-700 transition hover:bg-neutral-100 hover:text-neutral-900 dark:border-neutral-800 dark:bg-neutral-900/90 dark:text-neutral-200 dark:hover:bg-neutral-800 dark:hover:text-white"
    >
      <Icon className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
      {!compact && <span className="hidden sm:inline">{MODE_LABELS[mode]}</span>}
    </button>
  );
}
