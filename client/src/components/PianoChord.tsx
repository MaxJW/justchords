import { Note } from 'tonal';
import { chordNotes } from '../lib/transpose';

// One-octave keyboard highlighting the chord's pitch classes.
const WHITE_KEYS = [
  { note: 'C', chroma: 0 },
  { note: 'D', chroma: 2 },
  { note: 'E', chroma: 4 },
  { note: 'F', chroma: 5 },
  { note: 'G', chroma: 7 },
  { note: 'A', chroma: 9 },
  { note: 'B', chroma: 11 },
];
const BLACK_KEYS = [
  { chroma: 1, after: 0 },
  { chroma: 3, after: 1 },
  { chroma: 6, after: 3 },
  { chroma: 8, after: 4 },
  { chroma: 10, after: 5 },
];

export default function PianoChord({ chord, onClose }: { chord: string; onClose: () => void }) {
  const notes = chordNotes(chord);
  const chromas = new Set(notes.map((n) => Note.chroma(n)));

  const W = 44;
  const H = 110;
  const BW = 26;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" onClick={onClose}>
      <div className="backdrop-in absolute inset-0 bg-black/50" />
      <div
        className="sheet-in relative w-full max-w-lg rounded-t-3xl border-t border-line bg-raised p-5 pb-8 safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="font-display mb-1 text-center text-3xl font-semibold text-accent">
          {chord}
        </div>
        <div className="mb-4 text-center font-mono text-sm text-ink">
          {notes.length > 0 ? notes.join(' · ') : 'Not a recognized chord'}
        </div>
        {notes.length > 0 && (
          <svg
            viewBox={`0 0 ${WHITE_KEYS.length * W} ${H}`}
            className="mx-auto block w-full max-w-xs"
            role="img"
            aria-label={`Piano keys for ${chord}`}
          >
            {WHITE_KEYS.map((k, i) => (
              <rect
                key={k.note}
                x={i * W}
                y={0}
                width={W}
                height={H}
                rx={4}
                fill={chromas.has(k.chroma) ? 'var(--t-accent)' : '#f4efe4'}
                stroke="#15130f"
                strokeWidth={2}
              />
            ))}
            {BLACK_KEYS.map((k) => (
              <rect
                key={k.chroma}
                x={(k.after + 1) * W - BW / 2}
                y={0}
                width={BW}
                height={H * 0.62}
                rx={3}
                fill={chromas.has(k.chroma) ? 'var(--t-accent-deep)' : '#15130f'}
                stroke="#0a0908"
                strokeWidth={2}
              />
            ))}
          </svg>
        )}
      </div>
    </div>
  );
}
