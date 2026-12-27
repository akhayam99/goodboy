// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = join(__dirname, '..', '..', '..', '..', '..');

const sourceOf = ({ path }: { readonly path: string }): string =>
  readFileSync(join(REPO_ROOT, path), 'utf8');

const CARD = 'apps/desktop/src/features/workspace/components/StageBoard/StageBoardCard/index.tsx';
const NOW_LINE = 'apps/desktop/src/shared/components/BoardCard/CardNowLine.tsx';
const META_LINE = 'apps/desktop/src/shared/components/BoardCard/CardMetaLine.tsx';
const REQUESTS = 'apps/desktop/src/features/workspace/components/StageBoard/CardRequestsButton.tsx';
const REQUEST_MARKS =
  'apps/desktop/src/features/workspace/components/StageBoard/CardRequestMarks.tsx';
const FACTS = 'apps/desktop/src/features/workspace/components/StageBoard/CardFactsLine.tsx';
const SHELL = 'apps/desktop/src/shared/components/BoardCard/boardCardShell.ts';
const OPTION_ROW = 'apps/desktop/src/shared/components/AnswerOptionRow/index.tsx';

describe('a Board card colours only what says a state', () => {
  it('draws one dot, on the line that says what happens now, and no tone line', () => {
    expect(sourceOf({ path: NOW_LINE }).match(/<StatusDot /g)).toHaveLength(1);
    for (const path of [CARD, META_LINE, SHELL]) {
      expect(sourceOf({ path })).not.toMatch(/StatusDot|ToneBar|StatusMark/);
    }
    expect(sourceOf({ path: CARD })).not.toMatch(/highlighted=/);
  });

  it('shows the pointer on its title button, as it does on the card', () => {
    const source = sourceOf({ path: CARD });

    expect(source).toMatch(/min-w-0 cursor-pointer self-start rounded-sm text-left/);
    expect(source).toMatch(/shrink-0 cursor-pointer text-left/);
  });

  it('reveals nothing on hover: the menu and the facts are visible at rest or in the hover card', () => {
    const source = sourceOf({ path: CARD });

    expect(source).not.toMatch(/group-hover\/session-card:/);
    expect(source).not.toMatch(/opacity-0/);
  });

  it('takes the colour of a pull request and of its checks from the one map, on the icon and the word', () => {
    expect(sourceOf({ path: REQUEST_MARKS })).toMatch(/pullRequestStateToneOf\(\{ state \}\)/);
    expect(sourceOf({ path: META_LINE })).not.toMatch(
      /text-(success|danger|warning|info|merged|primary)/,
    );
    for (const path of [REQUESTS, REQUEST_MARKS, FACTS]) {
      expect(sourceOf({ path })).not.toMatch(/\b(bg|border|ring)-(success|danger|warning|info)/);
    }
  });
});

describe('an answer option number', () => {
  it('reads in the muted foreground, the faint one is under 4.5:1 at 11px', () => {
    const source = sourceOf({ path: OPTION_ROW });

    expect(source).toMatch(/tabular-nums text-muted-foreground/);
    expect(source).not.toMatch(/tabular-nums text-faint-foreground/);
  });
});
