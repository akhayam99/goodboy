// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { TOP_BAR_CONTROL } from '@goodboy/ui';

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
  it('sits right of the search inside the middle column, icon only, 28 px square', () => {
    const bar = sourceOf({ path: 'app/components/AppTopBar/index.tsx' });
    const pen = sourceOf({ path: 'app/components/AppTopBar/PenButton.tsx' });
    const middle = bar.slice(bar.indexOf('col-start-2'), bar.indexOf('col-start-3'));

    expect(middle.indexOf('<CommandCenter />')).toBeGreaterThan(-1);
    expect(middle.indexOf('<PenButton />')).toBeGreaterThan(middle.indexOf('<CommandCenter />'));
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

      expect(search).toContain('@min-chrome-labels/topbar:w-50');
      expect(searchPxOf({ barPx: width })).toBeGreaterThanOrEqual(SEARCH_LABELS_PX);
    },
  );

  it.each(BAR_WIDTHS)('keeps the Sessions label drawn at %i px', () => {
    const trigger = sourceOf({
      path: 'features/workspace/components/SessionsPopover/SessionsTrigger.tsx',
    });
    const label = trigger.slice(trigger.indexOf('<span>Sessions</span>') - 40);

    expect(trigger).toContain('<span>Sessions</span>');
    expect(label).not.toMatch(/hidden[^\n]*<span>Sessions<\/span>/);
    expect(trigger).toContain("'shrink-0 gap-1 px-2'");
  });

  it.each(BAR_WIDTHS)(
    'keeps the dot and the time at %i px beside three transcript buttons, since the right column never shrinks',
    () => {
      const bar = sourceOf({ path: 'app/components/AppTopBar/index.tsx' });
      const controls = sourceOf({
        path: 'app/components/AppTopBar/TranscribeControls/index.tsx',
      });
      const segment = sourceOf({
        path: 'app/components/AppTopBar/NowChip/NowTranscribingSegment.tsx',
      });
      const right = bar.slice(bar.indexOf('col-start-3'));

      expect(bar).toContain('grid-cols-[minmax(0,1fr)_auto_minmax(max-content,1fr)]');
      expect(right.indexOf('<TranscribeControls />')).toBeGreaterThan(-1);
      expect(right.indexOf('<NowChip')).toBeGreaterThan(right.indexOf('<TranscribeControls />'));
      expect(controls).toContain("'shrink-0 px-2 font-normal'");
      expect(segment).toContain('<StatusDot');
      expect(segment).toContain('{clock}');
      expect(segment).not.toMatch(/hidden[^\n]*\{clock\}/);
    },
  );

  it('puts the call in the right zone as a state of the now chip, never a second pill beside the pen', () => {
    const bar = sourceOf({ path: 'app/components/AppTopBar/index.tsx' });
    const right = bar.slice(bar.indexOf('col-start-3'));

    expect(right).toContain('<NowChip');
    expect(bar.match(/<PenButton/g)?.length).toBe(1);
  });
});
