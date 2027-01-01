// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type AgentId, type AutoAttemptId, type AutoDelegationId } from '@goodboy/types';
import type { AdmitChildInput } from '../admit';
import { HARBORLINE_PLACE, NOTIFY_MOUNT } from '../testing/fakePorts';
import { sharedFolderNotesOf } from './sharedFolderNotesOf';

type Place = typeof HARBORLINE_PLACE;

const writerIn = (mount: Place): AdmitChildInput => ({
  delegationId: brandId<AutoDelegationId>({ value: 'delegation-1' }),
  childAgentId: brandId<AgentId>({ value: 'agent-1' }),
  attemptId: brandId<AutoAttemptId>({ value: 'attempt-1' }),
  role: 'implementer',
  request: {},
  target: {
    mountId: mount.id,
    mountName: mount.mountName,
    branch: mount.branch,
    worktreePath: mount.worktreePath,
  },
  routing: {},
  reviseOf: null,
  inputArtifacts: [],
  isConfirmForced: false,
  deadlineAt: 0,
});

const notesOf = (mount: Place) =>
  sharedFolderNotesOf({
    children: [writerIn(mount), writerIn(mount)],
    slots: [0, 1],
    open: [],
  });

describe('the note on writers that share a folder', () => {
  it('names the project and offers no branch when it works in its folder', () => {
    expect(notesOf(HARBORLINE_PLACE)).toEqual([
      'child 1, child 2: They write in the same folder, harborline, so they work one after another.',
    ]);
  });

  it('still offers a branch of their own to writers of a repository', () => {
    const [note] = notesOf(NOTIFY_MOUNT);

    expect(note).toContain('on branch');
    expect(note).toContain('give each its own "branch"');
  });
});
