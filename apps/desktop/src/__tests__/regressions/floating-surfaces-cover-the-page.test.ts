// @vitest-environment happy-dom
import { join, relative, sep } from 'path';
import { describe, expect, it } from 'vitest';
import { COVER_SELECTOR } from '../../features/browser/createOverlayWatch';
import { sourceText } from '../helpers/sourceText';
import { treeFiles } from '../helpers/treeFiles';

const REPO_ROOT = join(__dirname, '..', '..', '..', '..', '..');
const ROOTS = [join(REPO_ROOT, 'apps', 'desktop', 'src'), join(REPO_ROOT, 'packages', 'ui', 'src')];
const SKIPPED = new Set(['__tests__', 'MockScene', 'node_modules', 'dist']);

type SourceParams = {
  readonly source: string;
};

const IS_SOURCE = /\.tsx?$/;
const IS_TEST = /\.test\.tsx?$/;

const FLOATS =
  /['"`\s]z-(?:popover|tooltip|toast|studio|drag|command-palette|onboarding|lightbox|boot)(?![-\w])|\bpopupClassName\b/;

const MARKS = [
  { source: /data-floating-layer/, selector: '[data-floating-layer]' },
  { source: /data-dropdown-portal/, selector: '[data-dropdown-portal]' },
  { source: /data-studio-slot/, selector: '[data-studio-slot]' },
  { source: /data-toast-cover/, selector: '[data-toast-cover]' },
  { source: /role="tooltip"/, selector: '[role="tooltip"]' },
  { source: /role="menu"/, selector: '[role="menu"]' },
  { source: /role="dialog"/, selector: '[role="dialog"]' },
  { source: /<dialog\b/, selector: 'dialog[open]' },
];

const EXEMPT: ReadonlyMap<string, string> = new Map([
  ['packages/ui/src/useDropdown/index.ts', 'gives the class to a popover that marks itself'],
  ['packages/ui/src/components/Tooltip.tsx', 'TooltipBubble draws the bubble and has the role'],
  ['packages/ui/src/components/DockDropGhost.tsx', 'a panel drag hides every page while it lasts'],
  ['packages/ui/src/pane/PaneDropGhost.tsx', 'marks a drop place while a drag lasts, never read'],
  [
    'apps/desktop/src/app/components/BootSplash/BootSplashExit.tsx',
    'plays before any page can open',
  ],
  [
    'apps/desktop/src/features/history/components/CommitsHistory/HistoryDragGhost.tsx',
    'follows the pointer inside the commits list',
  ],
  [
    'apps/desktop/src/features/session/components/SessionOverviewPane/TaskDragLayer.tsx',
    'follows the pointer inside the task list',
  ],
  [
    'apps/desktop/src/features/terminal/shellDrag/TerminalShellDropGhost.tsx',
    'marks a drop place inside the terminal',
  ],
  [
    'apps/desktop/src/features/workflows/components/WorkflowStudio/DragGhost.tsx',
    'follows the pointer inside the workflow editor',
  ],
  [
    'apps/desktop/src/features/workspace/pinDrag/PinDropGhost.tsx',
    'marks a drop place in the sidebar',
  ],
  [
    'apps/desktop/src/features/workspace/components/SessionSwitcher/index.tsx',
    'SwitcherPanel draws the box and marks itself',
  ],
]);

const isMarked = ({ source }: SourceParams): boolean =>
  MARKS.some((mark) => mark.source.test(source));

const surfaces = ROOTS.flatMap((directory) => treeFiles({ directory, skipped: SKIPPED }))
  .filter((path) => IS_SOURCE.test(path) && !IS_TEST.test(path))
  .map((path) => ({
    path: relative(REPO_ROOT, path).split(sep).join('/'),
    source: sourceText({ path }),
  }))
  .filter(({ source }) => FLOATS.test(source));

describe('a floating surface is seen by the page it covers', () => {
  it('marks every surface that floats, so the native page never hides one', () => {
    const unmarked = surfaces
      .filter(({ path, source }) => !EXEMPT.has(path) && !isMarked({ source }))
      .map(({ path }) => path);

    expect(
      unmarked,
      'A Browser page is drawn above the app. Put data-floating-layer="" on the box that floats.',
    ).toEqual([]);
  });

  it('has no exemption for a file that is gone, marked or no longer floats', () => {
    const open = new Set(
      surfaces.filter(({ source }) => !isMarked({ source })).map(({ path }) => path),
    );

    expect([...EXEMPT.keys()].filter((path) => !open.has(path))).toEqual([]);
  });

  it.each(MARKS)('knows $selector in the overlay watch', ({ selector }) => {
    expect(COVER_SELECTOR).toContain(selector);
  });

  it('catches a box that floats with no mark', () => {
    const source = '<div data-menu-portal className="fixed z-popover">';

    expect(FLOATS.test(source)).toBe(true);
    expect(isMarked({ source })).toBe(false);
  });
});
