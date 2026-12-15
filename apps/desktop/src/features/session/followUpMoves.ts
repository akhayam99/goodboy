import type { Agent } from '@goodboy/types';
import { stripControlMarkers } from '@goodboy/core/context';
import type { AgentKind } from './agent-kind';

export type FollowUpKind = Exclude<
  AgentKind,
  'resolver' | 'rewriter' | 'scribe' | 'pr-reviewer' | 'ci-debugger' | 'ci-fixer' | 'git' | 'auto'
>;

const FOLLOW_UP_KINDS: Readonly<Record<AgentKind, ReadonlyArray<FollowUpKind>>> = {
  reviewer: ['planner', 'implementer'],
  planner: ['implementer'],
  scout: ['planner', 'implementer'],
  debugger: ['implementer'],
  generic: [],
  auto: [],
  implementer: [],
  tester: [],
  docs: [],
  report: [],
  wireframe: [],
  resolver: [],
  rewriter: [],
  scribe: [],
  'ci-debugger': [],
  'ci-fixer': [],
  git: [],
  'pr-reviewer': [],
};

type KindsParams = {
  readonly sourceKind: AgentKind;
  readonly isInAutoTree?: boolean;
};

export const followUpKindsOf = ({
  sourceKind,
  isInAutoTree = false,
}: KindsParams): ReadonlyArray<FollowUpKind> =>
  isInAutoTree ? [] : (FOLLOW_UP_KINDS[sourceKind] ?? []);

type ComposeParams = {
  readonly sourceAgent: Agent;
  readonly summary: string;
};

export const composeFollowUpSeed = ({ sourceAgent, summary }: ComposeParams): string => {
  const trimmed = stripControlMarkers(summary).trim();
  const header = `Follow-up from ${sourceAgent.name}.`;
  if (trimmed === '') {
    return header;
  }
  return `${header}\n\n${trimmed}`;
};
