import type { SessionAttentionReason } from '@goodboy/types';
import type { ActionCardModel } from '../../central/next/actionCardsOf';

type Params = {
  readonly cards: ReadonlyArray<ActionCardModel>;
  readonly reason: SessionAttentionReason;
};

type CardKinds = ReadonlyArray<ActionCardModel['kind']>;

const REVIEW: CardKinds = ['fixRun', 'resolve-threads', 'push-branch'];

const STOPPED: CardKinds = [
  'sign-in',
  'agent',
  'failed',
  'timedOut',
  'neverStarted',
  'blocked',
  'resume-agents',
  'retry-agent',
];

const KINDS_OF: Readonly<Partial<Record<SessionAttentionReason, CardKinds>>> = {
  'needs-approval': ['sign-in'],
  'ci-failed': ['fix-checks', 'rerun-check', 'run-failing-test'],
  'changes-requested': REVIEW,
  'fix-needs-you': REVIEW,
  'fix-couldnt-fix': REVIEW,
  'push-failed': REVIEW,
  'agent-error': STOPPED,
  'run-stopped': STOPPED,
  'auto-needs-you': ['approve', ...STOPPED],
  'plan-approval': ['approve', 'plan-ready'],
};

export const movesOfReason = ({ cards, reason }: Params): ReadonlyArray<ActionCardModel> =>
  (KINDS_OF[reason] ?? []).flatMap((kind) => cards.filter((card) => card.kind === kind));
