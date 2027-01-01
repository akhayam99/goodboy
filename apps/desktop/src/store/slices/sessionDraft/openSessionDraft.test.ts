// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import type { ProjectId, WorkspaceId } from '@goodboy/types';
import { TEST_NOW } from '@goodboy/types/testing';
import { useAppStore } from '../../store';
import { freshBootstrapPhase } from '../bootstrap/phase';
import { SESSION_DRAFT_PLACE } from '../navigation/place';
import { openSessionDraft } from './openSessionDraft';

const WORKSPACE_ID = 'ws-cascadia' as WorkspaceId;
const PROJECT_ID = 'proj-cascadia' as ProjectId;

describe('openSessionDraft', () => {
  it('opens the normal New session page, also for a project that was never published', () => {
    const navigate = vi.fn();
    const state = {
      ...useAppStore.getState(),
      currentWorkspaceId: WORKSPACE_ID,
      bootstrapPhase: { [PROJECT_ID]: freshBootstrapPhase(TEST_NOW) },
      navigate,
    };

    openSessionDraft(() => state)();

    expect(navigate).toHaveBeenCalledExactlyOnceWith({ to: SESSION_DRAFT_PLACE });
  });

  it('does nothing without a workspace', () => {
    const navigate = vi.fn();

    openSessionDraft(() => ({ ...useAppStore.getState(), currentWorkspaceId: null, navigate }))();

    expect(navigate).not.toHaveBeenCalled();
  });
});
