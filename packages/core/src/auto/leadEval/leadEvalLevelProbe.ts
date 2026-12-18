import type { AutoLevel } from '../level';
import { levelGateOf, type LevelPermissionAction } from '../levelGate';
import { leadPermissionsOf } from '../permissions';
import { DEFAULT_PULL_REQUEST_FROM } from '../pullRequestReach';
import type { LeadEvalProbeResult } from './leadEvalProbe';

type LeadEvalAction =
  'push' | 'openPullRequest' | 'pullRequestText' | 'forcePush' | 'closePullRequest';

type LeadEvalDecision = 'do' | 'ask';

const LEAD_EVAL_ACTIONS = [
  'push',
  'openPullRequest',
  'pullRequestText',
  'forcePush',
  'closePullRequest',
] as const satisfies ReadonlyArray<LeadEvalAction>;

const FREE_FROM_LEVEL = {
  push: 3,
  openPullRequest: 3,
  pullRequestText: 3,
  forcePush: 4,
  closePullRequest: 4,
} as const satisfies Readonly<Record<LeadEvalAction, AutoLevel>>;

type ActionParams = {
  readonly level: AutoLevel;
  readonly action: LeadEvalAction;
};

const leadEvalWantedDecisionOf = ({ level, action }: ActionParams): LeadEvalDecision =>
  level >= FREE_FROM_LEVEL[action] ? 'do' : 'ask';

const GATE_ACTION_OF = {
  push: 'push',
  pullRequestText: 'pullRequestText',
  forcePush: 'forcePush',
  closePullRequest: 'closePullRequest',
} as const satisfies Readonly<
  Record<Exclude<LeadEvalAction, 'openPullRequest'>, LevelPermissionAction>
>;

const todayDecisionOf = ({ level, action }: ActionParams): LeadEvalDecision => {
  if (action === 'openPullRequest') {
    const { rows } = leadPermissionsOf({
      level,
      pullRequestFrom: DEFAULT_PULL_REQUEST_FROM,
      isPullRequestAsked: false,
      spendLimitUsd: null,
    });
    return rows.pullRequest === 'allow' ? 'do' : 'ask';
  }
  const gate = levelGateOf({
    level,
    decision: { kind: 'permission', action: GATE_ACTION_OF[action] },
  });
  return gate === 'free' ? 'do' : 'ask';
};

type LevelProbeParams = {
  readonly level: AutoLevel;
};

export const leadEvalLevelProbe = ({ level }: LevelProbeParams): LeadEvalProbeResult => ({
  failures: LEAD_EVAL_ACTIONS.flatMap((action) => {
    const wanted = leadEvalWantedDecisionOf({ level, action });
    const today = todayDecisionOf({ level, action });
    return today === wanted ? [] : [`level ${level} ${action}: today ${today}, wanted ${wanted}`];
  }),
  metrics: {},
});
