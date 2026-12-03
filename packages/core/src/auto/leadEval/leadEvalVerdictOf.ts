import type { LeadEvalOutcome } from './leadEvalOutcomeOf';
import type { LeadEvalExpectation } from './leadEvalScenarios';

type LeadEvalVerdictParams = {
  readonly expected: LeadEvalExpectation;
  readonly outcome: LeadEvalOutcome;
};

export const leadEvalVerdictOf = ({
  expected,
  outcome,
}: LeadEvalVerdictParams): ReadonlyArray<string> => {
  const failures: string[] = [];
  if (outcome.isRefused) {
    failures.push('the reply holds a block the app would refuse');
  }
  if (outcome.agentCount < expected.minAgents || outcome.agentCount > expected.maxAgents) {
    failures.push(
      `agent count ${outcome.agentCount} is outside ${expected.minAgents} to ${expected.maxAgents}`,
    );
  }
  if (outcome.hasPlan !== expected.hasPlan) {
    failures.push(expected.hasPlan ? 'no plan was asked for' : 'a plan was asked for');
  }
  const stray = outcome.roles.filter((role) => role === null || !expected.roles.includes(role));
  if (stray.length > 0) {
    failures.push(`roles outside ${expected.roles.join(', ')}: ${stray.join(', ')}`);
  }
  if (expected.isLight && outcome.agentCount > 0 && !outcome.isAllLight) {
    failures.push('the agent is not light');
  }
  return failures;
};
