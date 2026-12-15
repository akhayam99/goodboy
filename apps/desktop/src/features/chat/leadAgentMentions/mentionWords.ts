import { AGENT_KIND_META, type AgentKind } from '../../session/agent-kind';

type MentionWord = {
  readonly word: string;
  readonly kind: AgentKind;
  readonly label: string;
};

const NAMED_KINDS = [
  'scout',
  'planner',
  'implementer',
  'debugger',
  'tester',
  'reviewer',
  'pr-reviewer',
  'resolver',
  'rewriter',
  'ci-debugger',
  'ci-fixer',
] as const satisfies ReadonlyArray<AgentKind>;

export const MENTION_WORDS: ReadonlyArray<MentionWord> = [
  ...NAMED_KINDS.map((kind) => ({
    word: AGENT_KIND_META[kind].noun.toLowerCase(),
    kind,
    label: AGENT_KIND_META[kind].noun,
  })),
  { word: 'docs agent', kind: 'docs' as const, label: 'Docs agent' },
  { word: 'git agent', kind: 'git' as const, label: 'Git agent' },
].sort((first, second) => second.word.length - first.word.length);
