import { cn } from '../cn';
import { DECODE_FINAL_MS, DECODE_PARTIAL_MS, glyphGroupsOf, glyphsOf } from '../decodeGlyphs';
import { prefersReducedMotion } from '../prefersReducedMotion';
import { useDecodedWords } from '../useDecodedWords';
import { useGlyphFrame } from '../useGlyphFrame';

type Props = {
  readonly committed: string;
  readonly pendingCount: number;
  readonly isFinal: boolean;
  readonly isVoiced: boolean;
  readonly className?: string;
};

type WordsParams = {
  readonly words: ReadonlyArray<string>;
  readonly fixed: number;
  readonly frame: number;
};

const decodingTextOf = ({ words, fixed, frame }: WordsParams): string => {
  let left = fixed;
  return words
    .map((word, seed) => {
      const letters = Array.from(word);
      const kept = Math.min(letters.length, left);
      left -= kept;
      const rest = glyphsOf({ length: letters.length - kept, seed, frame });
      return `${letters.slice(0, kept).join('')}${rest}`;
    })
    .join(' ');
};

export const DecodingText = ({ committed, pendingCount, isFinal, isVoiced, className }: Props) => {
  const words = committed.split(/\s+/).filter((word) => word !== '');
  const { settled, progress } = useDecodedWords({
    count: words.length,
    durationMs: isFinal ? DECODE_FINAL_MS : DECODE_PARTIAL_MS,
  });
  const groups = isVoiced && !isFinal ? Math.max(1, pendingCount) : 0;
  const isDecoding = settled < words.length;
  const frame = useGlyphFrame({ isActive: groups > 0 || isDecoding });
  const arriving = words.slice(settled);
  const total = arriving.reduce((sum, word) => sum + Array.from(word).length, 0);
  const isReduced = prefersReducedMotion();
  const settledText = words.slice(0, settled).join(' ');

  return (
    <span aria-live="polite" data-decoding-text="" className={cn('text-foreground', className)}>
      <span className={isReduced ? 'animate-fade-in' : undefined}>{settledText}</span>
      {isDecoding ? (
        <span aria-hidden data-decoding-letters="">
          {settled > 0 ? ' ' : ''}
          {decodingTextOf({ words: arriving, fixed: Math.floor(progress * total), frame })}
        </span>
      ) : null}
      {groups > 0 ? (
        <span aria-hidden data-decoding-glyphs="" className="font-mono text-faint-foreground">
          {words.length > 0 ? ' ' : ''}
          {glyphGroupsOf({ count: groups, frame })}
        </span>
      ) : null}
    </span>
  );
};
