// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { brandId, type SecurityFindingId, type WorkspaceId } from '@goodboy/types';
import type { ReportErrorParams } from '../../../../store/slices/notifications/reportError';

const WORKSPACE_ID = 'ws-1' as WorkspaceId;

const h = vi.hoisted(() => ({
  loadSecurityFindings: vi.fn(async () => undefined),
  dismissSecurityFinding: vi.fn(async () => undefined),
  flagSecurityFindingAgain: vi.fn(async () => undefined),
  reportError: vi.fn(async (_params: ReportErrorParams) => undefined),
}));

const storeStateRef = {
  value: {
    openSecurityFindings: {} as Record<string, ReadonlyArray<unknown>>,
    dismissedSecurityFindings: {} as Record<string, ReadonlyArray<unknown>>,
    projectScripts: {} as Record<string, ReadonlyArray<unknown>>,
    projects: [] as ReadonlyArray<{ id: string; name: string }>,
    loadSecurityFindings: h.loadSecurityFindings,
    dismissSecurityFinding: h.dismissSecurityFinding,
    flagSecurityFindingAgain: h.flagSecurityFindingAgain,
    reportError: h.reportError,
  },
};

vi.mock('../../../../store', () => ({
  useAppStore: (selector: (state: unknown) => unknown) => selector(storeStateRef.value),
}));

import { tooltipTextOf } from '../../../../__tests__/helpers/tooltip';
import { SecurityFindingsSection } from './SecurityFindingsSection';

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  storeStateRef.value = {
    ...storeStateRef.value,
    openSecurityFindings: {},
    dismissedSecurityFindings: {},
    projectScripts: {},
    projects: [],
  };
});

describe('SecurityFindingsSection', () => {
  it('loads findings on mount and shows the empty state once ready', async () => {
    render(<SecurityFindingsSection workspaceId={WORKSPACE_ID} />);

    expect(screen.getByRole('status', { name: 'Checking saved scripts' })).toBeDefined();
    await waitFor(() =>
      expect(screen.getByText('No findings in your saved scripts.')).toBeDefined(),
    );
    expect(h.loadSecurityFindings).toHaveBeenCalledWith({ workspaceId: WORKSPACE_ID });
  });

  it('reads as the secrets band, its help line naming saved scripts only', () => {
    render(<SecurityFindingsSection workspaceId={WORKSPACE_ID} />);

    const section = screen.getByRole('region', { name: 'Secrets in saved scripts' });
    const heading = within(section).getByRole('heading', {
      level: 2,
      name: 'Secrets in saved scripts',
    });
    const help = 'Keys or tokens in your saved scripts. This text never leaves your Mac.';
    expect(tooltipTextOf({ element: heading })).toBe(help);
    expect(help.split(' ').length).toBeLessThanOrEqual(13);
  });

  it('names the script and project when it can resolve them', async () => {
    storeStateRef.value = {
      ...storeStateRef.value,
      openSecurityFindings: {
        [WORKSPACE_ID]: [
          {
            id: 'finding-1' as SecurityFindingId,
            workspaceId: WORKSPACE_ID,
            projectId: 'proj-1',
            subjectKind: 'script',
            subjectId: 'script-1',
            secretKind: 'github-token',
            fingerprint: 'fp-1',
            last4: '3f9a',
            firstSeenAt: new Date().toISOString(),
          },
        ],
      },
      projectScripts: { [WORKSPACE_ID]: [{ id: 'script-1', name: 'deploy' }] },
      projects: [{ id: 'proj-1', name: 'payments-api' }],
    };

    render(<SecurityFindingsSection workspaceId={WORKSPACE_ID} />);

    await waitFor(() =>
      expect(
        screen.getByText(
          '1 saved script looks like it contains a token: "deploy" in payments-api.',
        ),
      ).toBeDefined(),
    );
  });

  it('dismisses a finding as not a secret through a popover confirm', async () => {
    storeStateRef.value = {
      ...storeStateRef.value,
      openSecurityFindings: {
        [WORKSPACE_ID]: [
          {
            id: 'finding-1' as SecurityFindingId,
            workspaceId: WORKSPACE_ID,
            subjectKind: 'permission-rule',
            subjectId: 'rule-1',
            secretKind: 'aws-access-key',
            fingerprint: 'fp-2',
            last4: 'aaaa',
            firstSeenAt: new Date().toISOString(),
          },
        ],
      },
    };

    render(<SecurityFindingsSection workspaceId={WORKSPACE_ID} />);
    await waitFor(() => expect(screen.getByText('Not a secret')).toBeDefined());

    fireEvent.click(screen.getByRole('button', { name: 'Not a secret' }));
    const dialog = await screen.findByRole('dialog', { name: 'Stop flagging this value?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Not a secret' }));

    await waitFor(() =>
      expect(h.dismissSecurityFinding).toHaveBeenCalledWith({
        workspaceId: WORKSPACE_ID,
        findingId: 'finding-1',
      }),
    );
  });

  it('logs a failed Not a secret with a Retry that dismisses the same finding', async () => {
    h.dismissSecurityFinding.mockRejectedValueOnce(new Error('database is locked'));
    storeStateRef.value = {
      ...storeStateRef.value,
      openSecurityFindings: {
        [WORKSPACE_ID]: [
          {
            id: brandId<SecurityFindingId>({ value: 'finding-2' }),
            workspaceId: WORKSPACE_ID,
            subjectKind: 'permission-rule',
            subjectId: 'rule-2',
            secretKind: 'aws-access-key',
            fingerprint: 'fp-3',
            last4: 'bbbb',
            firstSeenAt: new Date().toISOString(),
          },
        ],
      },
    };

    render(<SecurityFindingsSection workspaceId={WORKSPACE_ID} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Not a secret' }));
    const dialog = await screen.findByRole('dialog', { name: 'Stop flagging this value?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Not a secret' }));

    await waitFor(() => expect(h.reportError).toHaveBeenCalledOnce());
    const reported = h.reportError.mock.calls[0]?.[0];
    expect(reported?.title).toBe("Couldn't stop flagging this value");
    expect(screen.queryByText('database is locked')).toBeNull();
    expect(await reported?.retry?.()).toBe(true);
    expect(h.dismissSecurityFinding).toHaveBeenLastCalledWith({
      workspaceId: WORKSPACE_ID,
      findingId: 'finding-2',
    });
  });

  it('flags a dismissed finding again from the collapsed group', () => {
    storeStateRef.value = {
      ...storeStateRef.value,
      dismissedSecurityFindings: {
        [WORKSPACE_ID]: [
          {
            id: 'finding-2' as SecurityFindingId,
            workspaceId: WORKSPACE_ID,
            subjectKind: 'script',
            subjectId: 'script-2',
            secretKind: 'openai-key',
            fingerprint: 'fp-3',
            last4: '1234',
            firstSeenAt: new Date().toISOString(),
          },
        ],
      },
    };

    render(<SecurityFindingsSection workspaceId={WORKSPACE_ID} />);
    fireEvent.click(screen.getByText('Dismissed 1'));
    fireEvent.click(screen.getByText('Flag again'));

    expect(h.flagSecurityFindingAgain).toHaveBeenCalledWith({
      workspaceId: WORKSPACE_ID,
      findingId: 'finding-2',
    });
  });
});
