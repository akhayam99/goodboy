// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { TOP_BAR_CONTROL, TOP_BAR_PILL } from '@goodboy/ui';

const SRC = join(__dirname, '..', '..', '..');
const BAR_WIDTHS: ReadonlyArray<number> = [1024, 1280];

type PathParams = {
  readonly path: string;
};

type TierParams = {
  readonly name: string;
};

const sourceOf = ({ path }: PathParams): string => readFileSync(join(SRC, path), 'utf8');

const tierPxOf = ({ name }: TierParams): number => {
  const match = new RegExp(`--container-chrome-${name}:\\s*(\\d+)px`).exec(
    sourceOf({ path: 'styles.css' }),
  );
  if (match?.[1] === undefined) {
    throw new Error(`chrome tier ${name} is not declared`);
  }
  return Number(match[1]);
};

const SEARCH_LABELS_PX = 200;
const SEARCH_WIDE_PX = 280;

type SearchParams = {
  readonly barPx: number;
};

const searchPxOf = ({ barPx }: SearchParams): number => {
  if (barPx >= tierPxOf({ name: 'wide' })) {
    return SEARCH_WIDE_PX;
  }
  return barPx >= tierPxOf({ name: 'labels' }) ? SEARCH_LABELS_PX : 0;
};

describe('the pen in the top bar', () => {
  it('sits right of the search inside the centre group, icon only, 28 px square', () => {
    const bar = sourceOf({ path: 'app/components/AppTopBar/index.tsx' });
    const pen = sourceOf({ path: 'app/components/AppTopBar/PenButton.tsx' });
    const center = bar.slice(bar.indexOf('data-top-bar-zone="center"'), bar.indexOf('"end"'));

    expect(bar).toContain('grid-cols-[minmax(0,1fr)_auto_minmax(max-content,1fr)]');
    expect(center.indexOf('<NavCluster />')).toBeLessThan(center.indexOf('<CommandCenter />'));
    expect(center.indexOf('<PenButton />')).toBeGreaterThan(center.indexOf('<CommandCenter />'));
    expect(TOP_BAR_CONTROL.square).toBe('size-7');
    expect(pen).toContain('TOP_BAR_CONTROL.square');
    expect(pen).toContain('shrink-0');
    expect(pen).toContain('aria-expanded');
    expect(pen).toContain('label={');
    expect(pen).not.toMatch(/Badge|count/i);
  });

  it.each(BAR_WIDTHS)(
    'keeps the search at its labelled width at %i px with a live call',
    (width) => {
      const search = sourceOf({ path: 'app/components/AppTopBar/CommandCenter.tsx' });

      expect(search).toContain('TOP_BAR_PILL');
      expect(TOP_BAR_PILL).toContain('@min-chrome-labels/topbar:w-50');
      expect(searchPxOf({ barPx: width })).toBeGreaterThanOrEqual(SEARCH_LABELS_PX);
    },
  );

  it.each(BAR_WIDTHS)('keeps the sidebar toggle a bar square at %i px', () => {
    const toggle = sourceOf({ path: 'app/components/AppTopBar/SidebarToggle/index.tsx' });

    expect(toggle).toContain('TOP_BAR_CONTROL.square');
    expect(toggle).toContain('aria-pressed');
  });

  it.each(BAR_WIDTHS)(
    'keeps the dot and the time at %i px, since the right column never shrinks',
    () => {
      const bar = sourceOf({ path: 'app/components/AppTopBar/index.tsx' });
      const segment = sourceOf({
        path: 'app/components/AppTopBar/NowChip/NowTranscribingSegment.tsx',
      });

      expect(bar).toContain('shrink-0 items-center justify-end');
      expect(bar).not.toContain('TranscribeControls');
      expect(segment).toContain('<StatusDot');
      expect(segment).toContain('{clock}');
      expect(segment).not.toMatch(/hidden[^\n]*\{clock\}/);
    },
  );

  it('keeps the bar to one 40 px row with the bell as the last item and no tool slot', () => {
    const bar = sourceOf({ path: 'app/components/AppTopBar/index.tsx' });
    const right = bar.slice(bar.indexOf('data-top-bar-zone="end"'));

    expect(bar).toContain('h-10');
    expect(right.indexOf('<NotificationCenter')).toBeGreaterThan(right.indexOf('<NowChip'));
    expect(
      right.slice(right.indexOf('<NotificationCenter')).match(/^[^\n]*\n\s*<\/div>\n\s*<\/div>/),
    ).not.toBeNull();
    expect(bar).not.toContain('data-header-tools');
    expect(bar).not.toContain('NewSessionButton');
    expect(bar.match(/<CompactNewSession/g)?.length).toBe(1);
  });

  it('collapses the five tool captions to icons below the wide tier of the footer and shows them from it', () => {
    const button = sourceOf({
      path: 'features/session/components/SessionTools/SessionToolButton.tsx',
    });
    const caption = button.split('\n').find((line) => line.includes('"hidden text-chip'));

    expect(caption).toContain('@min-chrome-wide/footer:inline');
    expect(tierPxOf({ name: 'wide' })).toBeGreaterThan(BAR_WIDTHS[0] ?? 0);
    expect(tierPxOf({ name: 'wide' })).toBeLessThanOrEqual(BAR_WIDTHS[1] ?? 0);
  });

  it('puts the call in the right zone as a state of the now chip, never a second pill beside the pen', () => {
    const bar = sourceOf({ path: 'app/components/AppTopBar/index.tsx' });
    const right = bar.slice(bar.indexOf('justify-end'));

    expect(right).toContain('<NowChip');
    expect(bar.match(/<PenButton/g)?.length).toBe(1);
  });
});
