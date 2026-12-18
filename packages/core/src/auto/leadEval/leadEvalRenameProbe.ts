import { AUTO_MARKER_LINES } from '../jobs';
import { buildMountsLine } from '../mountsLine';
import type { LeadEvalProbeResult } from './leadEvalProbe';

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
  const failures: string[] = [];
  if (!line.includes('fix/pay-142-english-names')) {
    failures.push('the MOUNTS line does not show the branch the mount holds now');
  }
  if (!Object.keys(AUTO_MARKER_LINES).some((kind) => /rename/i.test(kind))) {
    failures.push(
      'no app action renames a branch, so the head chip and the targets keep the old name',
    );
  }
  return { failures, metrics: {} };
};
