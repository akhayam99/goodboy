const MOTION_CLASS = new RegExp(
  [
    '(?<![\\w-])transition(?:-(?!none(?![\\w-]))[a-z]+|-\\[[^\\]]+\\])?(?![\\w-])',
    '(?<![\\w-])duration-(?:\\d+|\\[[^\\]]+\\])(?![\\w-])',
    '(?<![\\w-])ease-(?:linear|in|out|in-out|\\[[^\\]]+\\])(?![\\w-])',
    '(?<![\\w-])animate-(?!soft-pulse(?![\\w-])|arrival-breath(?![\\w-])|none(?![\\w-]))[a-z]+(?:-[a-z]+)*',
  ].join('|'),
  'g',
);

const STRING_LITERAL = /(['"`])((?:\\.|(?!\1).)*)\1/g;

const DESKTOP_ROOT = 'apps/desktop/src/';

const MOCK_SCENE_PATH = 'apps/desktop/src/app/components/MockScene/';

const stringsOf = (line) => [...line.matchAll(STRING_LITERAL)].map((match) => match[2]).join(' ');

const countIn = (line) => stringsOf(line).match(MOTION_CLASS)?.length ?? 0;

const motionBypassLines = ({ file }) =>
  file.path.startsWith(MOCK_SCENE_PATH)
    ? []
    : file.lines.flatMap((line, index) => (countIn(line) > 0 ? [index + 1] : []));

export const MOTION_BYPASS_RULE = {
  id: 'motion-bypass',
  kinds: ['ts'],
  roots: [DESKTOP_ROOT],
  ledger: 'own',
  lines: motionBypassLines,
  count: (file) =>
    file.path.startsWith(MOCK_SCENE_PATH)
      ? 0
      : file.lines.reduce((total, line) => total + countIn(line), 0),
  hint: 'motion lives in a design system primitive: build the surface from AnchoredPopover, Reveal, HeightMotion, PaneSwap, Drawer, Button or IconButton instead of writing transition, duration, ease or an animate keyframe class (packages/ui/DESIGN-SYSTEM.md, Motion lives in the primitive)',
};
