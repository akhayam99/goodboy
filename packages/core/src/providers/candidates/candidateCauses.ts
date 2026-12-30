import type { WorkflowRoutingDecision } from '@goodboy/types';

export type CandidateCause =
  | 'off'
  | 'not-connected'
  | 'signed-out'
  | 'backup-idle'
  | 'at-limit'
  | 'cooldown'
  | 'breaker'
  | 'budget'
  | 'outside-run'
  | 'failed-start'
  | 'no-browser'
  | 'no-model'
  | 'hidden'
  | 'no-access'
  | 'cli-too-old'
  | 'off-pin'
  | 'same-family'
  | 'unknown-model'
  | 'not-listed';

type CauseCopy = Readonly<{
  text: string;
  adjustment: WorkflowRoutingDecision['adjustment'];
}>;

export const CANDIDATE_CAUSES = {
  off: { text: 'turned off in Models', adjustment: 'disconnected' },
  'not-connected': { text: 'not connected', adjustment: 'disconnected' },
  'signed-out': { text: 'signed out', adjustment: 'disconnected' },
  'backup-idle': {
    text: 'backup, used only when no On provider can work',
    adjustment: 'disconnected',
  },
  'at-limit': { text: 'out of room until its limit resets', adjustment: 'cooldown' },
  cooldown: { text: 'cooling down after a limit', adjustment: 'cooldown' },
  breaker: { text: 'paused after repeated failures', adjustment: 'disconnected' },
  budget: { text: 'past its budget', adjustment: 'budget' },
  'outside-run': { text: 'not one of the providers for this run', adjustment: 'disconnected' },
  'failed-start': {
    text: 'an agent for this role did not start here',
    adjustment: 'disconnected',
  },
  'no-browser': {
    text: 'runs no commands in a scout, so it cannot work in the browser',
    adjustment: 'disconnected',
  },
  'no-model': { text: 'no model here fits this step', adjustment: 'unknown_model' },
  hidden: { text: 'hidden in Models', adjustment: 'hidden' },
  'no-access': { text: 'not on your account', adjustment: 'hidden' },
  'cli-too-old': { text: 'its CLI is too old for this model', adjustment: 'unknown_model' },
  'off-pin': { text: 'this role is pinned to other models', adjustment: 'hidden' },
  'same-family': { text: 'same model family as the writer of the change', adjustment: 'hidden' },
  'unknown-model': { text: 'not a model this build knows', adjustment: 'unknown_model' },
  'not-listed': { text: 'not a candidate for this step', adjustment: 'unknown_model' },
} as const satisfies Readonly<Record<CandidateCause, CauseCopy>>;

type CauseTextParams = {
  readonly cause: CandidateCause;
};

export const candidateCauseTextOf = ({ cause }: CauseTextParams): string =>
  CANDIDATE_CAUSES[cause].text;

type OrderFactParams = {
  readonly providerName: string;
  readonly order: number;
};

export const candidateOrderFactOf = ({ providerName, order }: OrderFactParams): string =>
  `${providerName} is #${order} in your order`;
