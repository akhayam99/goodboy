// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { brandId, type AgentId } from '@goodboy/types';
import { AutoPlanToolbar } from '.';
import type { AutoPlanApprovalModel } from '../useAutoPlanApproval';
import type { ArtifactApprovalView } from '../../chat/artifactApprovalOf';

afterEach(cleanup);

const NEEDS: ArtifactApprovalView = {
  word: 'Needs approval',
  tone: 'warning',
  state: 'needs_approval',
};
const NOT_NEEDED: ArtifactApprovalView = {
  word: 'No approval needed',
  tone: 'neutral',
  state: 'not_needed',
};

type ModelParams = { readonly approval: ArtifactApprovalView };

const modelOf = ({ approval }: ModelParams): AutoPlanApprovalModel => ({
  approval,
  version: 1,
  shownVersion: 1,
  blockedReason: 'This plan runs as 2 parts. Ask the planner to change it.',
  approveBlockedReason: null,
  rootAgentId: brandId<AgentId>({ value: 'agent-harborline' }),
  isBusy: false,
  isToldFailed: false,
  approve: vi.fn(async () => undefined),
  tellAuto: vi.fn(async () => undefined),
  askForChanges: vi.fn(),
  drop: vi.fn(async () => undefined),
  keep: vi.fn(async () => undefined),
});

describe('AutoPlanToolbar', () => {
  it('shows the approve button while a plan waits for approval', () => {
    render(<AutoPlanToolbar model={modelOf({ approval: NEEDS })} />);
    expect(screen.queryByRole('button', { name: 'Approve and start Build' })).not.toBeNull();
  });

  it('shows no approve button and no ask button when no approval is needed', () => {
    render(<AutoPlanToolbar model={modelOf({ approval: NOT_NEEDED })} />);
    expect(screen.queryByText('No approval needed')).not.toBeNull();
    expect(screen.queryByRole('button', { name: /Approve/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Ask for changes/ })).toBeNull();
  });
});
