// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { TOP_BAR_CONTROL, TOP_BAR_PILL } from '@goodboy/ui';

const SRC = join(__dirname, '..', '..', '..');

const CONTROL_SOURCES: ReadonlyArray<string> = [
  'app/components/AppTopBar/NavCluster/HistoryArrow.tsx',
  'app/components/AppTopBar/NowChip/NowPill.tsx',
  'app/components/AppTopBar/CompactNewSession.tsx',
  'features/notifications/components/NotificationCenter/BellButton.tsx',
];

const BAR_SIZES = /(?<![\w-])(?:h|size)-(?:5|6|8|9)(?![\w.-])/;

const sourceOf = ({ path }: { readonly path: string }): string =>
  readFileSync(join(SRC, path), 'utf8');

describe('every control in the top bar is 28 high and round', () => {
  it('has one token for the bar control: 28 high, square, rounded-full', () => {
    expect(TOP_BAR_CONTROL.heightPx).toBe(28);
    expect(TOP_BAR_CONTROL.height).toBe('h-7');
    expect(TOP_BAR_CONTROL.square).toBe('size-7');
    expect(TOP_BAR_CONTROL.radius).toBe('rounded-full');
  });

  it.each([
    'app/components/AppTopBar/CommandCenter.tsx',
    'features/voice/components/VoiceAnywhere/ListenPill.tsx',
  ])('%s takes its geometry from the shared pill', (path) => {
    expect(sourceOf({ path })).toContain('TOP_BAR_PILL');
    expect(TOP_BAR_PILL).toContain(TOP_BAR_CONTROL.height);
    expect(TOP_BAR_PILL).toContain(TOP_BAR_CONTROL.radius);
  });

  it.each(CONTROL_SOURCES)('%s takes its geometry from the token', (path) => {
    const text = sourceOf({ path });

    expect(text).toContain('TOP_BAR_CONTROL.');
    expect(text).toContain('TOP_BAR_CONTROL.radius');
  });

  it.each(CONTROL_SOURCES)('%s names no other control height', (path) => {
    const controlClasses = sourceOf({ path })
      .split('\n')
      .filter((line) => /'(?:flex|relative)[^']*'/.test(line) && !/h-(?:2|3|4)\b/.test(line));

    expect(controlClasses.filter((line) => BAR_SIZES.test(line))).toEqual([]);
  });

  it('keeps the bar container at 40 so a 28 control has 6px above and below', () => {
    expect(sourceOf({ path: 'app/components/AppTopBar/index.tsx' })).toContain('h-10');
  });

  it('shows a live call in the Now chip as a dot and time, with the word from a 1440 wide bar', () => {
    const segment = sourceOf({
      path: 'app/components/AppTopBar/NowChip/NowTranscribingSegment.tsx',
    });
    const word = segment.split('\n').find((line) => line.includes('TRANSCRIBING_WORD ='));

    expect(word).toContain('hidden');
    expect(word).toContain('@min-[1440px]/topbar:inline');
  });

  it('lays the unread count beside the bell so it never covers the icon', () => {
    const bell = sourceOf({
      path: 'features/notifications/components/NotificationCenter/BellButton.tsx',
    });
    const dot = bell.split('\n').find((line) => line.includes('data-bell-dot'));

    expect(dot).toBeDefined();
    expect(bell).not.toContain('absolute');
    expect(bell).not.toContain('bg-warning');
  });

  it('draws the bell count like a door or tab count: one toned number, no dot beside it', () => {
    const bell = sourceOf({
      path: 'features/notifications/components/NotificationCenter/BellButton.tsx',
    });

    expect(bell).toContain("tintClasses(hasUnreadDebt ? 'warning' : 'unread').text");
    expect(bell).not.toContain('StatusDot');
    expect(bell).not.toContain('text-primary');
  });
});
