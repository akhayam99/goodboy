const SPACING_ROOTS = ['apps/desktop/src/', 'packages/ui/src/'];
const SPACING_EXEMPT = /^apps[/]desktop[/]src[/]app[/]components[/]MockScene[/]/;
const GAP_OFF_SCALE = /(?<![\w-])gap-(?:[xy]-)?(?:3|6)(?![\w.-])/g;
const PADDING_OFF_SCALE =
  /(?<![\w-])(?:(?:p|py|pt|pb)-3|(?:p|px|py|pt|pb|pl|pr|ps|pe)-(?:5|7|9|[1-9]\d))(?![\w.-])/g;
const RAW_LAYOUT_GAP = /(?<![\w-])gap-(?:[xy]-)?(?:2|4|8)(?![\w.-])/g;
const RAW_LAYOUT_PADDING = /(?<![\w-])(?:p|px|py|pt|pb)-(?:4|6|8)(?![\w.-])/g;
const NAME_AS_MEASURE =
  /(?<![\w-])(?:size|w|h|min-w|min-h|max-w|max-h)-(?:tight|default|section|inset)(?![\w.-])/g;

const countOccurrences = ({ file, patterns }) =>
  file.lines.reduce(
    (total, line) =>
      total + patterns.reduce((sum, pattern) => sum + (line.match(pattern)?.length ?? 0), 0),
    0,
  );

const spacingRule = ({ id, patterns, hint }) => {
  const singles = patterns.map((pattern) => new RegExp(pattern.source));
  return {
    id,
    kinds: ['ts'],
    roots: SPACING_ROOTS,
    matches: (line) => singles.some((single) => single.test(line)),
    count: (file) => (SPACING_EXEMPT.test(file.path) ? 0 : countOccurrences({ file, patterns })),
    hint,
  };
};

export const SPACING_RULES = [
  spacingRule({
    id: 'gap-off-scale',
    patterns: [GAP_OFF_SCALE],
    hint: 'a gap between blocks is gap-tight (8), gap-default (16) or gap-section (32), never gap-3 (12) or gap-6 (24): a list or a label and its field is tight, fields and cards in a grid are default, sections are section (packages/ui/design/spacing.md#spacing-scale)',
  }),
  spacingRule({
    id: 'padding-off-scale',
    patterns: [PADDING_OFF_SCALE],
    hint: 'padding is p-default (16) on a card or drawer, px-inset and pb-inset (24) on a page, pb-section (32) under a reading head; 12 stays only as px-3, pl-3 or pr-3 inside a control, and 20, 28, 40, 48 are gone (packages/ui/design/spacing.md#spacing-scale)',
  }),
  spacingRule({
    id: 'raw-layout-spacing',
    patterns: [RAW_LAYOUT_GAP, RAW_LAYOUT_PADDING, NAME_AS_MEASURE],
    hint: 'write a layout gap or a padding of 16 and up with its name: gap-tight, gap-default, gap-section, p-default, px-inset, pb-inset, pb-section; gap-0.5, gap-1 and padding up to p-2 stay raw inside one control, and a spacing name is never a size (size-tight, w-section)',
  }),
];
