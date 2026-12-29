// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { storedSessionDraftText } from './storedSessionDraftText';

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'ws-harborline' });

const TEXT = {
  workflowGoal: 'Fix the totals and open a pull request',
  heldGoal: '',
  agentPrompt: '',
  autoGoal: '',
  outsideTexts: [{ source: 'the task ACME-12', text: 'Fix the totals and open a pull request' }],
};

beforeEach(() => localStorage.clear());

describe('storedSessionDraftText', () => {
  it('keeps the source of a text over a reload, and forgets both', () => {
    storedSessionDraftText.write({ workspaceId: WORKSPACE_ID, text: TEXT });
    expect(storedSessionDraftText.read({ workspaceId: WORKSPACE_ID })).toEqual(TEXT);

    storedSessionDraftText.forget({ workspaceId: WORKSPACE_ID });
    expect(localStorage.length).toBe(0);
  });
});
