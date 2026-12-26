// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { leadEvalStatusOf } from '@goodboy/core/auto/lead-eval';
import type { AutoDelegation } from '@goodboy/db';
import { aStep } from '../testing/traceFixtures';
import { agentCardOf } from './agentCardOf';
import { agentNewsOf } from './agentNewsOf';
import { agentRowStateOf } from './agentRowStateOf';
import { delegationCardOf } from './delegationCardOf';
import { moreWorkOf } from './moreWorkOf';
import { displayPlacesOf } from '../displayPlacesOf';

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
    for (const text of TEXTS) {
      const sent = sentOf({ text });
      const settled = settledOf({ text });
      const shown = [sent, settled]
        .map((delegation) => {
          const card = delegationCardOf({
            isReplaced: false,
            isLeadActive: false,
            delegation,
            childAgent: null,
          });
          return agentNewsOf({
            card,
            lines: agentCardOf({ card }),
            state: agentRowStateOf({ card }),
            places: displayPlacesOf({ delegations: [sent, delegation] }),
            revision: null,
            handoff: null,
            reason: null,
            closed: null,
            isStoppedByUser: false,
            phrase: null,
            moreWork: moreWorkOf({ delegation, delegations: [sent, settled] }),
            helperCount: 0,
          });
        })
        .join(' ');
      for (const [label, pattern] of SCANS) {
        if (pattern.test(shown)) {
          failures.push(`${label} reaches the screen from: ${text}`);
        }
      }
    }

    expect(leadEvalStatusOf({ tag: undefined, failures }), failures.join('; ')).toBe('pass');
  });
});
