import { useState } from 'react';
import { applyTheme, currentTheme, THEMES } from '../lib/theme';

/**
 * Theme chooser styled as a row of piano keys — press a key, get a theme.
 */
export default function ThemePicker({ onClose }: { onClose: () => void }) {
  const [active, setActive] = useState(currentTheme());

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" onClick={onClose}>
      <div className="backdrop-in absolute inset-0 bg-black/50" />
      <div
        className="sheet-in theme-fade relative w-full max-w-lg rounded-t-3xl border-t border-line bg-raised p-5 pb-8 safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 text-center">
          <div className="font-display text-xl font-semibold text-ink">Theme</div>
          <div className="text-xs text-faint">Press a key</div>
        </div>

        <div className="flex justify-center gap-2" role="radiogroup" aria-label="Theme">
          {THEMES.map((t) => {
            const selected = active === t.id;
            return (
              <button
                key={t.id}
                role="radio"
                aria-checked={selected}
                onClick={() => {
                  applyTheme(t.id);
                  setActive(t.id);
                }}
                className="piano-key flex w-20 flex-col items-center gap-2 rounded-b-lg border px-1 pt-2 pb-3"
                style={{
                  background: t.surface,
                  borderColor: selected ? t.accent : 'var(--t-line)',
                  boxShadow: selected
                    ? `0 0 0 1px ${t.accent}, 0 6px 16px rgba(0,0,0,.35)`
                    : '0 4px 10px rgba(0,0,0,.25)',
                }}
              >
                <span
                  className="mt-1 font-mono text-sm font-semibold"
                  style={{ color: t.accent }}
                >
                  C
                </span>
                <span className="text-[11px] font-medium" style={{ color: t.ink }}>
                  {t.name}
                </span>
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ background: selected ? t.accent : 'transparent' }}
                />
              </button>
            );
          })}
        </div>

        <p className="mt-4 text-center text-xs text-faint">
          {THEMES.find((t) => t.id === active)?.hint}
        </p>
      </div>
    </div>
  );
}
