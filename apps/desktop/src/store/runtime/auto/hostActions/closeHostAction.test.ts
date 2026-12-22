import { describe, expect, it, vi } from 'vitest';
import { brandId, type MountId, type SessionId } from '@goodboy/types';
import { closeHostAction } from './closeHostAction';

const SESSION = brandId<SessionId>({ value: 'session-harborline' });
const MOUNT = brandId<MountId>({ value: 'mount-ledger-core' });
const LABEL = 'close the pull request and keep its branch';

describe('closing a pull request from a marked action', () => {
  it('closes the pull request it names in the mount it names', async () => {
    const closePr = vi.fn(async () => undefined);

    const outcome = await closeHostAction({
      closePr,
      sessionId: SESSION,
      mountId: MOUNT,
      prNumber: 44,
      label: LABEL,
    });

    expect(closePr).toHaveBeenCalledWith(SESSION, 44, {
      mountId: MOUNT,
      isByLead: true,
    });
    expect(outcome).toEqual({ kind: 'done', line: `Did ${LABEL}` });
  });

  it('reports the error and claims nothing when the close fails', async () => {
    const closePr = vi.fn(async () => {
      throw new Error('GraphQL: Pull request is not open');
    });

    const outcome = await closeHostAction({
      closePr,
      sessionId: SESSION,
      mountId: MOUNT,
      prNumber: 44,
      label: LABEL,
    });

    expect(outcome.kind).toBe('failed');
    expect(outcome.line).toContain(`Could not ${LABEL}`);
    expect(outcome.line).toContain('Pull request is not open');
  });
});
