import { buildDeliveryText } from '../delivery';
import type { AutoLevel } from '../level';
import { LEAD_PLAN_NONE_TEXT } from '../leadPlanText';
import { buildMountsLine } from '../mountsLine';
import { EMPTY_USER_FACTS } from '../outboxPayload';
import { buildAutoSystemPrompt } from '../prompt';
import { LEAD_EVAL_MOUNTS, type LeadEvalScenario } from './leadEvalScenarios';

export type LeadEvalPrompt = Readonly<{
  system: string;
  message: string;
}>;

type LeadEvalPromptParams = {
  readonly scenario: LeadEvalScenario;
  readonly level: AutoLevel;
};

export const leadEvalPromptOf = ({ scenario, level }: LeadEvalPromptParams): LeadEvalPrompt => ({
  system: buildAutoSystemPrompt({ isDelegationEnabled: true, level }),
  message: buildDeliveryText({
    ledgerBlock: '',
    budgetLine: 'BUDGET: 5.00 USD cap, 0.00 USD spent.',
    mountsLine: buildMountsLine({
      mounts: LEAD_EVAL_MOUNTS.map((mount) => ({
        id: mount.id,
        mountName: mount.name,
        branch: mount.branch,
        projectId: `project-${mount.name}`,
        worktreePath: `/work/${mount.name}`,
        revision: 1,
        isAttached: true,
        diskState: 'present',
      })),
    }),
    digestBlock: '',
    planBlock: LEAD_PLAN_NONE_TEXT,
    artifactsBlock: '',
    rows: [
      {
        id: `msg-${scenario.id}`,
        payload: { kind: 'user', text: scenario.ask, facts: EMPTY_USER_FACTS },
      },
    ],
    childLabels: new Map(),
    isRestart: false,
  }),
});
