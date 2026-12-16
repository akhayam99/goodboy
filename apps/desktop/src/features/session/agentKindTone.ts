import type { AgentKindLabel } from '@goodboy/core/first-turn-classifier';

export const AGENT_TONES = ['lead', 'build', 'check', 'explore', 'write'] as const;

export type AgentTone = (typeof AGENT_TONES)[number];

export type AgentTint = Readonly<{
  fg: string;
  bg: string;
  wash: string;
  ring: string;
}>;

const TONE_OF_KIND: Readonly<Record<AgentKindLabel, AgentTone>> = {
  auto: 'lead',
  generic: 'lead',
  implementer: 'build',
  debugger: 'build',
  resolver: 'build',
  rewriter: 'build',
  'ci-fixer': 'build',
  git: 'build',
  reviewer: 'check',
  'pr-reviewer': 'check',
  tester: 'check',
  'ci-debugger': 'check',
  scout: 'explore',
  planner: 'explore',
  scribe: 'write',
  docs: 'write',
  report: 'write',
  wireframe: 'write',
};

const TINT: Readonly<Record<AgentTone, AgentTint>> = {
  lead: {
    fg: 'text-agent-lead',
    bg: 'bg-agent-lead',
    wash: 'bg-agent-lead/8',
    ring: 'ring-agent-lead/25',
  },
  build: {
    fg: 'text-agent-build',
    bg: 'bg-agent-build',
    wash: 'bg-agent-build/8',
    ring: 'ring-agent-build/25',
  },
  check: {
    fg: 'text-agent-check',
    bg: 'bg-agent-check',
    wash: 'bg-agent-check/8',
    ring: 'ring-agent-check/25',
  },
  explore: {
    fg: 'text-agent-explore',
    bg: 'bg-agent-explore',
    wash: 'bg-agent-explore/8',
    ring: 'ring-agent-explore/25',
  },
  write: {
    fg: 'text-agent-write',
    bg: 'bg-agent-write',
    wash: 'bg-agent-write/8',
    ring: 'ring-agent-write/25',
  },
};

type KindParams = {
  readonly kind: AgentKindLabel;
};

export const agentToneOf = ({ kind }: KindParams): AgentTone => TONE_OF_KIND[kind];

export const agentTintOf = ({ kind }: KindParams): AgentTint => TINT[agentToneOf({ kind })];
