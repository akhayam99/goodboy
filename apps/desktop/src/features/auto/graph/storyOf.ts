import type { AutoDelegation } from '@goodboy/db';
import type { Agent } from '@goodboy/types';
import type { AgentRouting } from '../../../store/slices/turn/agentRouting/agentRoutingOf';
import { closedSentenceOf } from '../closedSentenceOf';
import { delegationClosedOf } from '../delegationClosedOf';
import { delegationSentenceOf } from '../delegationSentenceOf';
import { delegationResultOf } from '../chat/delegationResultOf';
import { madeOf } from './madeOf';
import type { RunGraphStartedBy, RunGraphStory } from './runGraphTypes';
import { triesOf } from './triesOf';

type Params = {
  readonly attempts: ReadonlyArray<AutoDelegation>;
  readonly agent: Agent | null;
  readonly routing: AgentRouting | null;
  readonly stateWord: string;
  readonly spendUsd: number | null;
  readonly startedBy: RunGraphStartedBy;
  readonly gitlabHosts: ReadonlyArray<string>;
};

const EMPTY_MADE: RunGraphStory['made'] = {
  changedFileCount: 0,
  changedPaths: [],
  changedTotals: null,
  isPushed: false,
  pullRequest: null,
  reportCount: 0,
  questionCount: 0,
};

export const storyOf = ({
  attempts,
  agent,
  routing,
  stateWord,
  spendUsd,
  startedBy,
  gitlabHosts,
}: Params): RunGraphStory => {
  const ran = {
    provider: routing?.provider ?? null,
    model: routing?.model ?? null,
    effort: routing?.effort ?? null,
  };
  const latest = attempts[attempts.length - 1];
  if (latest === undefined) {
    return {
      firstLine: agent?.outputSummary ?? stateWord,
      verdict: null,
      made: EMPTY_MADE,
      startedBy,
      ...ran,
      spendUsd,
      tries: [],
    };
  }
  const view = delegationResultOf({ result: latest.result });
  const said = view?.envelope?.said ?? '';
  const verdict = view?.envelope?.verdict ?? null;
  const closed = delegationClosedOf({ delegation: latest });
  const told =
    said.trim() === ''
      ? (view?.summary ??
        (closed === null ? null : closedSentenceOf({ mark: closed })) ??
        delegationSentenceOf({ delegation: latest }))
      : said.trim();
  return {
    firstLine: told ?? stateWord,
    verdict,
    made: madeOf({ result: latest.result, view, gitlabHosts }),
    startedBy,
    ...ran,
    spendUsd,
    tries: triesOf({ attempts }),
  };
};
