import { buildDeliveryText } from '../delivery';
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
};

export const leadEvalPromptOf = ({ scenario }: LeadEvalPromptParams): LeadEvalPrompt => ({
  system: buildAutoSystemPrompt({ isDelegationEnabled: true }),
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
