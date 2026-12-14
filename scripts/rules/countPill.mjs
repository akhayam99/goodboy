const ROUNDED_FULL = /(?<![\w-])rounded-full(?![\w-])/;
const TABULAR = /(?<![\w-])tabular-nums(?![\w-])/;
const CHIP_TEXT = /(?<![\w-])text-chip(?![\w-])/;
const BOX_SHAPE = /(?<![\w-])(?:[\w-]+:)*(?:min-w|size)-\d/;

export const COUNT_PILL_RULE = {
  id: 'count-pill',
  kinds: ['ts'],
  count: (file) =>
    file.lines.filter(
      (line) =>
        ROUNDED_FULL.test(line) &&
        TABULAR.test(line) &&
        CHIP_TEXT.test(line) &&
        BOX_SHAPE.test(line),
    ).length,
  hint: 'a counter is CountBadge: a tone dot with the number beside it, never a number inside a filled pill (packages/ui/DESIGN-SYSTEM.md, Count badge)',
};
