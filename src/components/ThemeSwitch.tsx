/** Light / System / Dark, in the sidebar. A single sun or moon button when it is collapsed. */
import { Monitor, Moon, Sun } from 'lucide-react';
import { useResolvedTheme, useThemeStore } from '../store/themeStore';
import type { ThemeChoice } from '../store/themeStore';

const OPTIONS: { value: ThemeChoice; label: string; icon: typeof Sun }[] = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'dark', label: 'Dark', icon: Moon },
];

export function ThemeSwitch({ compact }: { compact: boolean }) {
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);
  const shown = useResolvedTheme();

  if (compact) {
    const next = shown === 'dark' ? 'light' : 'dark';
    const Icon = shown === 'dark' ? Moon : Sun;
    return (
      <button
        type="button"
        onClick={() => setTheme(next)}
        className="mx-auto flex rounded-lg p-1.5 text-ink-soft transition hover:bg-ink/5 hover:text-ink"
        title={`Switch to the ${next} theme`}
        aria-label={`Switch to the ${next} theme`}
      >
        <Icon size={18} />
      </button>
    );
  }

  return (
    <div className="pt-1">
      <p className="mb-1 text-[10px] font-bold tracking-wider text-ink-soft/70 uppercase">Theme</p>
      <div
        className="flex rounded-full border border-line bg-surface/70 p-0.5"
        role="radiogroup"
        aria-label="Theme"
      >
        {OPTIONS.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={theme === value}
            onClick={() => setTheme(value)}
            title={value === 'system' ? 'Follow the computer’s setting' : `${label} theme`}
            className={`flex flex-1 items-center justify-center gap-1 rounded-full px-1.5 py-1 text-xs font-semibold transition ${
              theme === value ? 'bg-ink text-paper shadow-sm' : 'text-ink-soft hover:text-ink'
            }`}
          >
            <Icon size={13} />
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
