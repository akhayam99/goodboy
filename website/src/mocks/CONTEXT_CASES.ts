import type { ProviderId } from '../components/BrandIcons';
import type { AgentKind } from './kit/spec';

type CaseAgent = {
  readonly kind: AgentKind;
  readonly provider: ProviderId;
  readonly model: string;
};

export type ContextCase = {
  readonly key: 'next' | 'fail';
  readonly label: string;
  readonly from: CaseAgent;
  readonly to: CaseAgent;
  readonly ending: 'done' | 'failed';
  readonly reason: string;
  readonly isWriting: boolean;
  readonly description: string;
};

export const CONTEXT_CASES: ReadonlyArray<ContextCase> = [
  {
    key: 'next',
    label: 'Next agent',
    from: { kind: 'planner', provider: 'anthropic', model: 'Opus 5.5 High' },
    to: { kind: 'implementer', provider: 'codex', model: 'GPT-6.2 Sol Medium' },
    ending: 'done',
    reason: 'Finished',
    isWriting: true,
    description:
      'The planner finishes and its decisions and summary go into the shared context. The implementer starts and receives the goal, the decisions and the summary, about 1.2k tokens. The explanations stay with you.',
  },
  {
    key: 'fail',
    label: 'Agent fails',
    from: { kind: 'implementer', provider: 'anthropic', model: 'Sonnet 5.5 Medium' },
    to: { kind: 'implementer', provider: 'codex', model: 'GPT-6.2 Sol Medium' },
    ending: 'failed',
    reason: 'Out of tokens',
    isWriting: false,
    description:
      'The implementer runs out of tokens. A new implementer on another provider starts and receives the same goal, decisions and summary from the shared context, so nothing is explained again.',
  },
];
