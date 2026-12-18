export const DECODE_GLYPHS = '⟊⟟⌇⍀⎓⏚▚▞◫◬◭◮⧫⧖⧗⌬⍜⍟⎔⏣◰◳◴◷⟁⟐';

export const DECODE_FRAME_MS = 90;
export const DECODE_PARTIAL_MS = 240;
export const DECODE_FINAL_MS = 520;
export const MAX_PENDING_GROUPS = 12;

type GlyphsParams = {
  readonly length: number;
  readonly seed: number;
  readonly frame: number;
};

export const glyphsOf = ({ length, seed, frame }: GlyphsParams): string => {
  const glyphs = Array.from(DECODE_GLYPHS);
  return Array.from(
    { length },
    (_, index) => glyphs[(seed * 7 + index * 5 + frame * 3) % glyphs.length],
  ).join('');
};

type GroupsParams = {
  readonly count: number;
  readonly frame: number;
};

export const glyphGroupsOf = ({ count, frame }: GroupsParams): string =>
  Array.from({ length: Math.min(count, MAX_PENDING_GROUPS) }, (_, index) =>
    glyphsOf({ length: 3 + ((index * 5 + 1) % 4), seed: index, frame }),
  ).join(' ');
