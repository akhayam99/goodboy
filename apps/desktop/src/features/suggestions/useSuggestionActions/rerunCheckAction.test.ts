// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type MountId, type ProjectId, type WorkspaceId } from '@goodboy/types';

const { rerunFailedJobs } = vi.hoisted(() => ({
  rerunFailedJobs: vi.fn(async (_params: unknown) => undefined),
}));

vi.mock('../../integrations/github/rerunFailedJobs', () => ({ rerunFailedJobs }));

import { checkReruns } from '../../integrations/github/checkReruns';
import { rerunNotes } from '../../integrations/github/rerunNotes';
import { rerunCheckAction } from './rerunCheckAction';

const payload = {
  mountId: brandId<MountId>({ value: 'mount-ledger-core' }),
  prNumber: 418,
  checkName: 'integration-tests',
  detailsUrl: 'https://github.com/acme/ledger-core/actions/runs/9001/job/42',
  runId: '9001',
  cwd: '/work/ledger-core',
};
const workspaceId = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const projectId = brandId<ProjectId>({ value: 'project-ledger-core' });

describe('rerunCheckAction', () => {
  beforeEach(() => {
    rerunNotes.reset();
    checkReruns.reset();
    rerunFailedJobs.mockClear();
    rerunFailedJobs.mockResolvedValue(undefined);
  });

  it('reruns the failed jobs of the named run in the named worktree', async () => {
    const action = rerunCheckAction({ payload, workspaceId, projectId });
    expect(action?.label).toBe('Run again');
    await action?.run();
    expect(rerunFailedJobs).toHaveBeenCalledWith({
      runId: '9001',
      cwd: '/work/ledger-core',
      workspaceId,
      projectId,
    });
  });

  it('fails with a title that names the check, and Retry runs it again', async () => {
    rerunFailedJobs.mockRejectedValueOnce(new Error('run 9001 cannot be rerun'));
    const action = rerunCheckAction({ payload, workspaceId, projectId });
    expect(action?.failureTitle).toBe("Couldn't rerun integration-tests");
    await expect(action?.run()).rejects.toThrow('run 9001 cannot be rerun');
    await action?.run();
    expect(rerunFailedJobs).toHaveBeenCalledTimes(2);
  });

  it('is disabled and runs nothing when the project of the mount is unknown', async () => {
    const action = rerunCheckAction({ payload, workspaceId, projectId: null });
    expect(action?.isDisabled).toBe(true);
    await action?.run();
    expect(rerunFailedJobs).not.toHaveBeenCalled();
  });

  it('notes the rerun for the watch only after the rerun was accepted', async () => {
    rerunFailedJobs.mockRejectedValueOnce(new Error('run 9001 cannot be rerun'));
    const action = rerunCheckAction({ payload, workspaceId, projectId });
    await expect(action?.run()).rejects.toThrow('run 9001 cannot be rerun');
    expect(rerunNotes.snapshot()).toBe('');
    await action?.run();
    expect(rerunNotes.snapshot()).toBe('mount-ledger-core');
  });

  it('marks every failed row of that run, and a press on one of them asks nothing more', async () => {
    const jobAt = (id: number, repo = 'ledger-core') =>
      `https://github.com/acme/${repo}/actions/runs/9001/job/${id}`;
    const checks = [42, 45].map((id) => ({
      name: `job-${id}`,
      conclusion: 'failure' as const,
      detailsUrl: jobAt(id),
      durationMs: null,
    }));
    const action = rerunCheckAction({ payload, workspaceId, projectId, checks });

    await action?.run();
    await action?.run();

    expect(rerunFailedJobs).toHaveBeenCalledTimes(1);
    expect(checkReruns.phaseOf({ url: jobAt(45) })).toBe('asked');
    expect(checkReruns.phaseOf({ url: jobAt(45, 'notify-relay') })).toBe('idle');
    expect(checkReruns.phaseOf({ url: jobAt(99) })).toBe('idle');
  });
});
