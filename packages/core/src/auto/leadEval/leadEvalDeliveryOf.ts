import { buildDeliveryText, type BuildDeliveryParams } from '../delivery';
import { LEAD_PLAN_NONE_TEXT } from '../leadPlanText';
import { buildMountsLine } from '../mountsLine';
import { LEAD_EVAL_MOUNTS } from './leadEvalScenarios';

type LeadEvalDeliveryParams = {
  readonly rows: BuildDeliveryParams['rows'];
  readonly isRestart: boolean;
  readonly digestBlock?: string;
  readonly runLedgerBlock?: string;
  readonly isResumed?: boolean;
  readonly userActsLine?: string;
};

export const leadEvalDeliveryOf = ({
  rows,
  isRestart,
  digestBlock = '',
  runLedgerBlock = '',
  isResumed = false,
  userActsLine = '',
}: LeadEvalDeliveryParams): string =>
  buildDeliveryText({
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
    userActsLine,
    digestBlock,
    planBlock: LEAD_PLAN_NONE_TEXT,
    artifactsBlock: '',
    rows,
    childLabels: new Map(),
    isRestart,
    isResumed,
    runLedgerBlock,
  });
