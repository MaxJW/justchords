import { Fragment, useMemo } from 'react';
import { buildSheet, parseSong, type SheetWord } from '../lib/chordpro';
import { isChord, transposeChord } from '../lib/transpose';

interface Props {
  content: string;
  semitones: number;
  preferFlats: boolean;
  fontSize: number;
  onChordTap: (chord: string) => void;
}

function ChordRow({
  word,
  onChordTap,
}: {
  word: SheetWord;
  onChordTap: (chord: string) => void;
}) {
  const nodes = [];
  let cursor = 0;
  for (const [i, range] of word.chords.entries()) {
    if (range.start > cursor) {
      nodes.push(<Fragment key={`t${i}`}>{word.above.slice(cursor, range.start)}</Fragment>);
    }
    const chord = word.above.slice(range.start, range.end);
    nodes.push(
      <span
        key={`c${i}`}
        role="button"
        tabIndex={0}
        onClick={() => onChordTap(chord)}
        className="cursor-pointer font-semibold text-accent active:opacity-60"
      >
        {chord}
      </span>,
    );
    cursor = range.end;
  }
  if (cursor < word.above.length) {
    nodes.push(<Fragment key="tail">{word.above.slice(cursor)}</Fragment>);
  }
  return <span className="block">{nodes}</span>;
}

export default function ChordSheet({
  content,
  semitones,
  preferFlats,
  fontSize,
  onChordTap,
}: Props) {
  const lines = useMemo(() => parseSong(content), [content]);
  const blocks = useMemo(
    () => buildSheet(lines, (c) => (isChord(c) ? transposeChord(c, semitones, preferFlats) : c)),
    [lines, semitones, preferFlats],
  );

  return (
    <div className="font-mono leading-snug text-ink" style={{ fontSize }}>
      {blocks.map((block, i) => {
        switch (block.kind) {
          case 'blank':
            return <div key={i} className="h-[1em]" />;
          case 'section':
            return (
              <div
                key={i}
                className="mt-4 mb-1 font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-faint"
              >
                {block.name}
              </div>
            );
          case 'mono':
            return (
              <div key={i} className="overflow-x-auto">
                <div className="whitespace-pre">{block.lines.join('\n')}</div>
              </div>
            );
          case 'line':
            return (
              // Each word is a flex item, so the line reflows between words and
              // every chord stays over the syllable it belongs to.
              <div key={i} className="flex flex-wrap items-end whitespace-pre">
                {block.words.map((word, j) => (
                  // Never shrink below the content (that would squeeze the
                  // chord row out of its box), but never exceed the screen.
                  <span key={j} className="max-w-full shrink-0">
                    {word.above && <ChordRow word={word} onChordTap={onChordTap} />}
                    {/* A token too wide for the screen (a pasted URL, say) is
                        the one case where breaking mid-word beats scrolling. */}
                    {word.text && (
                      <span className="block whitespace-pre-wrap [overflow-wrap:anywhere]">
                        {word.text}
                      </span>
                    )}
                  </span>
                ))}
              </div>
            );
        }
      })}
    </div>
  );
}
