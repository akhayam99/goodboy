// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { leadEvalStatusOf } from '@goodboy/core/auto/lead-eval';
import type { AutoDelegation } from '@goodboy/db';
import { brandId, type Agent, type SessionId } from '@goodboy/types';
import { aView } from '../testing/autoViewFixtures';
import { aStep } from '../testing/traceFixtures';
import { agentCardOf } from './agentCardOf';
import { agentRowFactOf } from './agentRowFactOf';
import { agentRowStateOf } from './agentRowStateOf';
import { delegationCardOf } from './delegationCardOf';
import { SentWorkLine } from './SentWorkLine';
import { sentWorkOf } from './sentWorkOf';
import { displayPlacesOf } from '../displayPlacesOf';

afterEach(cleanup);

const WORKTREE_ID_RE = /\bgb-[0-9a-z]{5,}\b/;
const HOME_PATH_RE = /(?:\/(?:Users|home)\/[\w.-]+|~)\/\S*/;
const UUID_RE = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/;

const REASON_CODE_RE =
  /\b(?:model_not_available|kickoff_failed|process_error|no_closing_envelope)\b/;

const SCANS = [
  ['a worktree id', WORKTREE_ID_RE],
  ['a home path', HOME_PATH_RE],
  ['a uuid', UUID_RE],
  ['a reason code', REASON_CODE_RE],
] as const;

const HOME = ['', 'Users', 'robinhale', 'work', 'ledger-core'].join('/');

const TEXTS = [
  'gb-9r7w8o detached at origin/main, gb-iq3mmm untouched',
  `Delete the branch in ${HOME}/src`,
  'Resume mount 0b6f3c1e-7a42-4d0e-9c1b-5e8d2f7a1b34',
  'Edit ~/work/notify-relay/README.md',
  'Previous attempt failed before starting (model_not_available). Run the same read-only diagnosis',
  'It stopped with kickoff_failed on ledger-core',
] as const;

type LineParams = {
  readonly text: string;
};

const sentOf = ({ text }: LineParams): AutoDelegation => {
  const first = aStep({ key: 'a', step: '1', at: 1_000 });
  const next = aStep({ key: 'b', step: '2', at: 2_000, state: 'running' });
  return {
    ...next,
    childAgentId: first.childAgentId,
    request: { ...next.request, continueWith: { from: 'auto', text } },
    target: { mountName: 'ledger-core', mountId: 'gb-9r7w8o', branch: 'ak/ledger-retry' },
  };
};

const settledOf = ({ text }: LineParams): AutoDelegation =>
  aStep({ key: 'c', step: '3', said: text, mount: 'ledger-core' });

describe('screen-scan: no worktree id, home path, uuid or reason code on screen', () => {
  it('shows an area and a branch where the Lead surfaces carry a raw id or path', () => {
    const failures: string[] = [];
    const agents: ReadonlyArray<Agent> = [];
    for (const text of TEXTS) {
      const sent = sentOf({ text });
      const [work] = sentWorkOf({ view: aView({ delegations: [sent] }), agents });
      const { container, unmount } = render(
        work === undefined ? (
          <span />
        ) : (
          <SentWorkLine
            sessionId={brandId<SessionId>({ value: 'session-1' })}
            work={work}
            onOpen={() => undefined}
          />
        ),
      );
      const delegation = settledOf({ text });
      const card = delegationCardOf({
        isReplaced: false,
        isLeadActive: false,
        delegation,
        childAgent: null,
      });
      const fact = agentRowFactOf({
        card,
        lines: agentCardOf({ card }),
        state: agentRowStateOf({ card }),
        places: displayPlacesOf({ delegations: [sent, delegation] }),
        handoff: null,
      });
      const shown = `${container.textContent ?? ''} ${container.innerHTML} ${fact ?? ''}`;
      for (const [label, pattern] of SCANS) {
        if (pattern.test(shown)) {
          failures.push(`${label} reaches the screen from: ${text}`);
        }
      }
      unmount();
    }

    expect(leadEvalStatusOf({ tag: undefined, failures }), failures.join('; ')).toBe('pass');
  });
});
