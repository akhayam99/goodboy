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

const PREVIEW_CHARACTERS = 48;

const guidanceRuleText = ({ rules }: RulesParams): string => {
  const text = rules.standingGuidance.trim().replace(/\s+/g, ' ');
  if (text === '') {
    return 'No instructions';
  }
  const shown =
    text.length > PREVIEW_CHARACTERS ? `${text.slice(0, PREVIEW_CHARACTERS).trimEnd()}…` : text;
  return `Instructions: ${shown}`;
};

export const workflowRulesSummary = ({ rules }: RulesParams): string =>
  [spendRuleText({ rules }), guidanceRuleText({ rules })].join(' · ');

export const canonicalWorkflowRules = ({ rules }: RulesParams): string =>
  JSON.stringify({
    spendLimitUsd: rules.spendLimitUsd,
    spendLimitMode: rules.spendLimitMode,
    standingGuidance: rules.standingGuidance,
    guidanceRoles: rules.guidanceRoles,
    ...(rules.canOrchestratorPickModel === true && { canOrchestratorPickModel: true }),
  });
