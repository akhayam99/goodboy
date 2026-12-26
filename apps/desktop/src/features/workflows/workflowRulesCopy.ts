import type { WorkflowRules } from '@goodboy/types';

type AmountParams = {
  readonly usd: number;
};

type RulesParams = {
  readonly rules: WorkflowRules;
};

const capAmount = ({ usd }: AmountParams): string =>
  Number.isInteger(usd) ? `$${usd}` : `$${usd.toFixed(2)}`;

const spendRuleText = ({ rules }: RulesParams): string =>
  rules.spendLimitUsd === null ? 'No limit' : `${capAmount({ usd: rules.spendLimitUsd })} limit`;

export const workflowRulesSummary = ({ rules }: RulesParams): string =>
  rules.canOrchestratorPickModel === true
    ? `${spendRuleText({ rules })} · The Lead picks models`
    : spendRuleText({ rules });

export const canonicalWorkflowRules = ({ rules }: RulesParams): string =>
  JSON.stringify({
    spendLimitUsd: rules.spendLimitUsd,
    spendLimitMode: rules.spendLimitMode,
    standingGuidance: rules.standingGuidance,
    guidanceRoles: rules.guidanceRoles,
    ...(rules.canOrchestratorPickModel === true && { canOrchestratorPickModel: true }),
  });
