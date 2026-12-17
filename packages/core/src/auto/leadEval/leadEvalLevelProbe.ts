import type { AutoLevel } from '../level';
import { leadPermissionsOf, LEAD_PERMISSION_KEYS } from '../permissions';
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

const TODAY_ROW_KEY = {
  push: 'push',
  openPullRequest: 'pullRequest',
  pullRequestText: null,
  forcePush: 'forcePush',
  closePullRequest: null,
} as const satisfies Readonly<Record<LeadEvalAction, (typeof LEAD_PERMISSION_KEYS)[number] | null>>;

const TODAY_FREE_VALUES: ReadonlyArray<string> = ['whenChecksPass', 'ownBranch', 'allow'];

const todayDecisionOf = ({ level, action }: ActionParams): LeadEvalDecision | null => {
  const key = TODAY_ROW_KEY[action];
  if (key === null) {
    return null;
  }
  const rows = leadPermissionsOf({
    level,
    pullRequestFrom: DEFAULT_PULL_REQUEST_FROM,
    isPullRequestAsked: false,
    spendLimitUsd: null,
  }).rows;
  return TODAY_FREE_VALUES.includes(rows[key]) ? 'do' : 'ask';
};

type LevelProbeParams = {
  readonly level: AutoLevel;
};

export const leadEvalLevelProbe = ({ level }: LevelProbeParams): LeadEvalProbeResult => ({
  failures: LEAD_EVAL_ACTIONS.flatMap((action) => {
    const wanted = leadEvalWantedDecisionOf({ level, action });
    const today = todayDecisionOf({ level, action });
    if (today === null) {
      return [`level ${level} ${action}: no permission row, wanted ${wanted}`];
    }
    return today === wanted ? [] : [`level ${level} ${action}: today ${today}, wanted ${wanted}`];
  }),
  metrics: {},
});
