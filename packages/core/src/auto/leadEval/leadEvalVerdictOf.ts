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
  if (outcome.refusals.length > 0) {
    failures.push(`the app refuses ${outcome.refusals.length} child(ren) of the crew`);
  }
  if (outcome.agentCount > expected.maxAgents) {
    failures.push(`agent count ${outcome.agentCount} is above ${expected.maxAgents}`);
  }
  if (!expected.hasPlan && !expected.moves.includes(outcome.move)) {
    failures.push(`the app reads the move as ${outcome.move}, not ${expected.moves.join(' or ')}`);
  }
  if (outcome.hasPlan !== expected.hasPlan) {
    failures.push(expected.hasPlan ? 'no plan was asked for' : 'a plan was asked for');
  }
  const stray = outcome.roles.filter((role) => role === null || !expected.roles.includes(role));
  if (stray.length > 0) {
    failures.push(`roles outside ${expected.roles.join(', ')}: ${stray.join(', ')}`);
  }
  return failures;
};
