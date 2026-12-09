// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readNestedBaseline, writeNestedBaseline, type NestedCounts } from './nestedBaseline';
import { pageFoldersOf } from './pageFolders';
import { IS_UPDATING, countMatches, openingTags } from './scanControls';

const BASELINE_FILE = 'column-edges.baseline.json';
const CONTROL_TAGS = ['button', 'Button', 'IconButton'] as const;
const PAGE_SIDE_PADDING = /(?<![\w-])p[xlrse]-(?!inset(?![\w-]))[\w.]+(?![\w.-])/g;
const CONTROL_SIDE_PADDING = /(?<![\w-])p[xlr]-3(?![\w.-])/g;

const pageSidePaddingOf = ({ text }: { readonly text: string }): number =>
  text.includes('<PaneShell') ? countMatches({ text, pattern: PAGE_SIDE_PADDING }) : 0;

const controlSidePaddingOf = ({ text }: { readonly text: string }): number =>
  CONTROL_TAGS.flatMap((name) => openingTags({ text, name })).reduce(
    (total, tag) => total + countMatches({ text: tag, pattern: CONTROL_SIDE_PADDING }),
    0,
  );

const measure = (): NestedCounts =>
  Object.fromEntries(
    pageFoldersOf().flatMap(({ folder, files }) => {
      const counts = {
        pageSidePadding: files.reduce((total, { text }) => total + pageSidePaddingOf({ text }), 0),
        controlSidePadding: files.reduce(
          (total, { text }) => total + controlSidePaddingOf({ text }),
          0,
        ),
      };
      return counts.pageSidePadding + counts.controlSidePadding > 0
        ? [[folder, counts] as const]
        : [];
    }),
  );

const KEYS = ['pageSidePadding', 'controlSidePadding'] as const;

describe('a page folder keeps its text on the column edge', () => {
  it('counts side padding in a PaneShell file that is not the inset token', () => {
    const page = '<PaneShell><div className="px-6 pl-2 md:pr-4 px-inset pl-inset px-0"></div>';
    expect(pageSidePaddingOf({ text: page })).toBe(4);
    expect(pageSidePaddingOf({ text: '<div className="px-6">' })).toBe(0);
  });

  it('counts a lateral 12 on a button, not on a row or a chip', () => {
    expect(controlSidePaddingOf({ text: '<Button className="px-3 py-1">x</Button>' })).toBe(1);
    expect(
      controlSidePaddingOf({ text: '<button className={cn("pl-3", "pr-3")}>x</button>' }),
    ).toBe(2);
    expect(controlSidePaddingOf({ text: '<IconButton className="px-2" />' })).toBe(0);
    expect(controlSidePaddingOf({ text: '<div className="px-3">' })).toBe(0);
  });

  it('finds the page folders, never an empty sweep', () => {
    expect(pageFoldersOf().length).toBeGreaterThan(30);
  });

  it('adds no side padding to a page folder beyond its baseline', () => {
    const current = measure();
    if (IS_UPDATING) {
      writeNestedBaseline({ file: BASELINE_FILE, counts: current });
      return;
    }
    const baseline = readNestedBaseline({ file: BASELINE_FILE });
    const folders = [...new Set([...Object.keys(current), ...Object.keys(baseline)])].sort();
    const lines = folders.flatMap((folder) =>
      KEYS.map((key) => ({
        folder,
        key,
        count: current[folder]?.[key] ?? 0,
        allowed: baseline[folder]?.[key] ?? 0,
      })),
    );
    const slack = lines
      .filter(({ count, allowed }) => count < allowed)
      .map(
        ({ folder, key, count, allowed }) => `  - ${folder} ${key}: ${count} (baseline ${allowed})`,
      );
    const grown = lines
      .filter(({ count, allowed }) => count > allowed)
      .map(
        ({ folder, key, count, allowed }) => `  - ${folder} ${key}: ${count} (baseline ${allowed})`,
      );
    expect(
      slack,
      `A ratchet only falls: lower the baseline with GOODBOY_UPDATE_BASELINE=1 on this guard.\n${slack.join('\n')}`,
    ).toEqual([]);
    expect(
      grown,
      `The page body sets the text edge (px-inset, packages/ui/DESIGN-SYSTEM.md, Column edges): a page file adds no side padding of its own, and a control takes its side padding from its size, not px-3:\n${grown.join('\n')}`,
    ).toEqual([]);
  });
});
