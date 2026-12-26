import { hostActionsOf } from '../hostActions';
import { canJobEmitMarker } from '../jobs';
import { buildMountsLine } from '../mountsLine';
import type { LeadEvalProbeResult } from './leadEvalProbe';

const RENAME_REPLY =
  '<<branch-rename mount="m1" from="hl/pay-142-names" to="fix/pay-142-english-names">><</branch-rename>>';

export const leadEvalRenameProbe = (): LeadEvalProbeResult => {
  const line = buildMountsLine({
    mounts: [
      {
        id: 'm1',
        mountName: 'web-app',
        branch: 'fix/pay-142-english-names',
        projectId: 'project-web-app',
        worktreePath: '/work/web-app',
        revision: 2,
        isAttached: true,
        diskState: 'present',
      },
    ],
  });
  const actions = hostActionsOf({ text: RENAME_REPLY });
  const failures: string[] = [];
  if (!line.includes('fix/pay-142-english-names')) {
    failures.push('the MOUNTS line does not show the branch the mount holds now');
  }
  if (!actions.some((action) => action.kind === 'renameBranch')) {
    failures.push(
      'no app action renames a branch, so the head chip and the targets keep the old name',
    );
  }
  if (!canJobEmitMarker({ job: 'git', kind: 'renameBranch' })) {
    failures.push('the git job cannot emit the rename');
  }
  return { failures, metrics: {} };
};
