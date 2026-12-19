import type { AutoLevel } from '../level';
import { EMPTY_USER_FACTS } from '../outboxPayload';
import { buildAutoSystemPrompt } from '../prompt';
import { leadEvalDeliveryOf } from './leadEvalDeliveryOf';
import type { LeadEvalScenario } from './leadEvalScenarios';

export type LeadEvalPrompt = Readonly<{
  system: string;
  message: string;
}>;

type LeadEvalPromptParams = {
  readonly scenario: LeadEvalScenario;
  readonly level: AutoLevel;
};

export const leadEvalPromptOf = ({ scenario, level }: LeadEvalPromptParams): LeadEvalPrompt => ({
  system: buildAutoSystemPrompt({ level }),
  message: leadEvalDeliveryOf({
    rows: [
      {
        id: `msg-${scenario.id}`,
        payload: { kind: 'user', text: scenario.ask, facts: EMPTY_USER_FACTS },
      },
    ],
    isRestart: false,
  }),
});
