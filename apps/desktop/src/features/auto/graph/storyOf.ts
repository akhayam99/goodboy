import type { AutoDelegation } from '@goodboy/db';
import type { Agent } from '@goodboy/types';
import { delegationResultOf } from '../chat/delegationResultOf';
import { textField } from '../chat/readJson';
import { madeOf } from './madeOf';
import type { RunGraphStartedBy, RunGraphStory } from './runGraphTypes';
import { triesOf } from './triesOf';

type Params = {
  readonly attempts: ReadonlyArray<AutoDelegation>;
  readonly agent: Agent | null;
  readonly stateWord: string;
  readonly spendUsd: number | null;
  readonly startedBy: RunGraphStartedBy;
  readonly gitlabHosts: ReadonlyArray<string>;
};

const EMPTY_MADE: RunGraphStory['made'] = {
  changedFileCount: 0,
  changedTotals: null,
  isPushed: false,
  pullRequest: null,
  reportCount: 0,
  questionCount: 0,
};

export const storyOf = ({
  attempts,
  agent,
  stateWord,
  spendUsd,
  startedBy,
  gitlabHosts,
}: Params): RunGraphStory => {
  const latest = attempts[attempts.length - 1];
  if (latest === undefined) {
    return {
      firstLine: agent?.outputSummary ?? stateWord,
      verdict: null,
      made: EMPTY_MADE,
      startedBy,
      provider: agent?.providerOverride ?? null,
      model: agent?.modelOverride ?? null,
      effort: agent?.effort ?? null,
      spendUsd,
      tries: [],
    };
  }
  const view = delegationResultOf({ result: latest.result });
  const said = view?.envelope?.said ?? '';
  const verdict = view?.envelope?.verdict ?? null;
  return {
    firstLine: said.trim() !== '' ? said.trim() : (view?.summary ?? stateWord),
    verdict,
    made: madeOf({ result: latest.result, view, gitlabHosts }),
    startedBy,
    provider: textField({ source: latest.routing, key: 'provider' }),
    model: textField({ source: latest.routing, key: 'model' }),
    effort: textField({ source: latest.routing, key: 'effort' }),
    spendUsd,
    tries: triesOf({ attempts }),
  };
};
