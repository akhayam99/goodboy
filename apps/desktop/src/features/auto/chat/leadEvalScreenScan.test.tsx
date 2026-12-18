// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { leadEvalStatusOf } from '@goodboy/core/auto/lead-eval';
import { brandId, type AgentId } from '@goodboy/types';
import { SentWorkLine } from './SentWorkLine';

afterEach(cleanup);

const WORKTREE_ID_RE = /\bgb-[0-9a-f]{6,}\b/;
const HOME_PATH_RE = /\/(Users|home)\/[\w.-]+\/\S*/;
const UUID_RE = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/;

const SCANS = [
  ['a worktree id', WORKTREE_ID_RE],
  ['a home path', HOME_PATH_RE],
  ['a uuid', UUID_RE],
] as const;

const TASKS = [
  'Detach gb-4f9a2c1 at origin/main',
  `Delete the branch in ${['', 'Users', 'robinhale', 'work', 'web-app'].join('/')}`,
  'Resume mount 0b6f3c1e-7a42-4d0e-9c1b-5e8d2f7a1b34',
] as const;

describe('screen-scan: no worktree id, home path or uuid on screen', () => {
  it('shows an area and a branch where the work line carries a raw id or path', () => {
    const failures: string[] = [];
    for (const task of TASKS) {
      const { container, unmount } = render(
        <SentWorkLine
          work={{
            key: 'k',
            agentId: brandId<AgentId>({ value: 'agent-git' }),
            name: 'Git',
            task,
            beforeMs: 1,
          }}
          onOpen={() => undefined}
        />,
      );
      const shown = `${container.textContent ?? ''} ${container.innerHTML}`;
      for (const [label, pattern] of SCANS) {
        if (pattern.test(shown)) {
          failures.push(`the sent work line shows ${label}`);
        }
      }
      unmount();
    }
    const status = leadEvalStatusOf({ tag: 'v4-n8', failures });

    expect(status === 'expected-fail', 'screen-scan passes now: remove its v4-n8 tag').toBe(true);
  });
});
