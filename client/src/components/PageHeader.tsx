import { useState, type ReactNode } from 'react';
import ThemePicker from './ThemePicker';

/** Page title row with the piano-key theme trigger on the right. */
export default function PageHeader({ title }: { title: ReactNode }) {
  const [open, setOpen] = useState(() => location.hash === '#themes');
  return (
    <div className="flex items-center justify-between py-4">
      <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">{title}</h1>
      <button
        onClick={() => setOpen(true)}
        aria-label="Change theme"
        className="rounded-lg border border-line bg-raised p-2 text-faint active:text-ink"
      >
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <rect x="1.5" y="2" width="4" height="14" rx="1" stroke="currentColor" strokeWidth="1.5" />
          <rect x="7" y="2" width="4" height="14" rx="1" stroke="currentColor" strokeWidth="1.5" />
          <rect x="12.5" y="2" width="4" height="14" rx="1" stroke="currentColor" strokeWidth="1.5" />
          <rect x="4" y="2" width="2.5" height="8" fill="currentColor" />
          <rect x="9.5" y="2" width="2.5" height="8" fill="currentColor" />
        </svg>
      </button>
      {open && <ThemePicker onClose={() => setOpen(false)} />}
    </div>
  );
}
