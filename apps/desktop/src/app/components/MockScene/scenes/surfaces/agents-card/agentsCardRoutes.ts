export type AgentsCardRoute = Readonly<{
  provider: 'anthropic' | 'codex';
  model: string;
  effort: string;
}>;

const AGENTS_CARD_ROUTES: Readonly<Record<string, AgentsCardRoute>> = {
  implementer: { provider: 'codex', model: 'gpt-5.5', effort: 'medium' },
  tester: { provider: 'anthropic', model: 'claude-sonnet-5-5', effort: 'medium' },
  'ci-fixer': { provider: 'codex', model: 'gpt-5.5', effort: 'low' },
  reviewer: { provider: 'anthropic', model: 'claude-opus-5-5', effort: 'high' },
  docs: { provider: 'anthropic', model: '', effort: '' },
};

const FALLBACK: AgentsCardRoute = AGENTS_CARD_ROUTES['implementer'] ?? {
  provider: 'codex',
  model: 'gpt-5.5',
  effort: 'medium',
};

type RoleParams = {
  readonly role: string;
};

export const agentsCardRouteOf = ({ role }: RoleParams): AgentsCardRoute =>
  AGENTS_CARD_ROUTES[role] ?? FALLBACK;
