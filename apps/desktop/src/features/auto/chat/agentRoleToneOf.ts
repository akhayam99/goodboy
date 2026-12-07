import type { Tone } from '@goodboy/ui';
import type { AgentKind } from '../../session/agent-kind';

type Params = {
  readonly role: AgentKind;
};

const TONE_OF: Readonly<Partial<Record<AgentKind, Tone>>> = {
  scout: 'info',
  planner: 'draft',
  implementer: 'primary',
  tester: 'success',
  reviewer: 'merged',
  'pr-reviewer': 'merged',
  debugger: 'unread',
  'ci-debugger': 'unread',
  'ci-fixer': 'unread',
};

export const agentRoleToneOf = ({ role }: Params): Tone => TONE_OF[role] ?? 'neutral';
