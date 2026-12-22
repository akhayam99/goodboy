// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { ActionDefinition } from '../types';
import { DIFF_KIND } from './diff';
import { pushDoneLabel } from './gitRuns';
import { PULL_REQUEST_KIND } from './pullRequest';
import { allKindActions } from '../testing/allKindActions';

const MUTATING: ReadonlyArray<string> = [
  'diff.rebase',
  'diff.push',
  'diff.abortRebase',
  'diff.removeWorktree',
  'pullRequest.markReady',
  'pullRequest.merge',
  'pullRequest.reopen',
  'pullRequest.convertToDraft',
  'pullRequest.close',
  'pullRequest.cancelAutoMerge',
  'pullRequest.mergeWhenGreen',
];

const OPENS_A_FORM: ReadonlyArray<string> = ['diff.createPullRequest'];

const SAYS_IT_IN_A_TOAST: ReadonlyArray<string> = ['diff.archiveSession'];

const isAsync = (action: ActionDefinition<never>): boolean =>
  action.run.constructor.name === 'AsyncFunction';

const ALL: ReadonlyArray<ActionDefinition<never>> = [
  ...DIFF_KIND.actions,
  ...PULL_REQUEST_KIND.actions,
];

describe('every mutating button action says what is happening and what happened', () => {
  it('lists each mutating action in the registry', () => {
    const ids = ALL.map((action) => action.id);
    expect(MUTATING.filter((id) => !ids.includes(id))).toEqual([]);
  });

  it.each(MUTATING)('%s defines pendingLabel and doneLabel', (id) => {
    const action = ALL.find((candidate) => candidate.id === id);
    expect(action?.pendingLabel).toBeTypeOf('function');
    expect(action?.doneLabel).toBeTypeOf('function');
  });

  it('puts every async action of the diff and pull request kinds in the list', () => {
    const unlisted = ALL.filter(
      (action) =>
        isAsync(action) &&
        !MUTATING.includes(action.id) &&
        !OPENS_A_FORM.includes(action.id) &&
        !SAYS_IT_IN_A_TOAST.includes(action.id),
    ).map((action) => action.id);
    expect(unlisted).toEqual([]);
  });

  it('gives a done word to every action that has a pending word', () => {
    const missing = ALL.filter(
      (action) => action.pendingLabel !== undefined && action.doneLabel === undefined,
    ).map((action) => action.id);
    expect(missing).toEqual([]);
  });
});

type Exception = {
  readonly reason: string;
  readonly ids: ReadonlyArray<string>;
};

const FAST_LOCAL_WRITES: ReadonlyArray<Exception> = [
  {
    reason: 'a local database write that ends in well under 150 ms',
    ids: [
      'agent.detachFromAuto',
      'agent.markAutoFinished',
      'agent.model',
      'artifact.delete',
      'artifact.deletePermanently',
      'artifact.restore',
      'captureLine.delete',
      'chat.delete',
      'chats.delete',
      'mount.forget',
      'notification.delete',
      'notification.markRead',
      'notification.markUnread',
      'notifications.markAllRead',
      'port.hide',
      'port.pin',
      'port.unpin',
      'reminder.markDone',
      'reviewComment.accept',
      'reviewComment.editReply',
      'reviewComment.undo',
      'session.moveAbove',
      'session.moveBelow',
      'session.moveLeft',
      'session.moveRight',
      'sessions.markUnread',
      'task.moveTo',
      'task.takeOff',
      'task.unlink',
      'writeReview.deleteDraft',
      'writeReview.discard',
    ],
  },
  {
    reason: 'opens, reveals or copies and waits on no host, git or process',
    ids: [
      'artifact.copySource',
      'artifact.edit',
      'artifact.openInBrowser',
      'artifact.saveSource',
      'artifact.showInFinder',
      'mount.openInTerminalApp',
      'mount.openPullRequest',
      'mount.openReview',
      'port.reveal',
      'provider.copyCliPath',
      'session.openBeside',
      'session.terminalApp',
      'terminalTab.copyPath',
    ],
  },
  {
    reason: 'opens a form or a sign in flow, and the form draws its own busy',
    ids: ['diff.createPullRequest', 'mount.createPullRequest', 'provider.reauth'],
  },
  {
    reason: 'starts or stops an agent and returns; the agent row and its stopping phase say it',
    ids: [
      'agent.close',
      'artifact.newVariant',
      'artifact.regenerate',
      'artifact.retry',
      'artifact.runAgain',
      'artifact.runPlan',
      'artifact.stop',
      'port.stopAll',
      'reviewComment.addToRun',
      'reviewComment.sendChangeToRun',
    ],
  },
  {
    reason: 'archives a batch of sessions, a confirm panel owns its busy and says it in a toast',
    ids: ['diff.archiveSession', 'doneLane.archiveAll', 'doneLane.archiveOlder'],
  },
];

const FAST_LOCAL_IDS: ReadonlyArray<string> = FAST_LOCAL_WRITES.flatMap(({ ids }) => ids);

describe('every kind', () => {
  const waiting = allKindActions().filter((action) => isAsync(action));

  it('gives a pending word to every async action, or names why it needs none', () => {
    const unlisted = waiting
      .filter((action) => action.pendingLabel === undefined && !FAST_LOCAL_IDS.includes(action.id))
      .map((action) => action.id)
      .sort();
    expect(unlisted).toEqual([]);
  });

  it('keeps the list of exceptions to real actions that still need no word', () => {
    const stale = FAST_LOCAL_IDS.filter(
      (id) => !waiting.some((action) => action.id === id && action.pendingLabel === undefined),
    );
    expect(stale).toEqual([]);
  });

  it('gives every exception a reason', () => {
    expect(FAST_LOCAL_WRITES.filter(({ reason }) => reason === '')).toEqual([]);
  });
});

describe('pushDoneLabel', () => {
  const facts = {
    branch: 'hl/fix-credit',
    unpushed: 1,
    ahead: 0,
    isDiverged: false,
    onlyOnline: null,
  };

  it('counts the commits that left and names origin', () => {
    expect(pushDoneLabel({ facts })).toBe('Pushed 1 commit to origin.');
    expect(pushDoneLabel({ facts: { ...facts, unpushed: 3 } })).toBe('Pushed 3 commits to origin.');
  });

  it('says force pushed for a diverged branch and counts its own commits', () => {
    expect(pushDoneLabel({ facts: { ...facts, isDiverged: true, ahead: 2, unpushed: 5 } })).toBe(
      'Force pushed 2 commits to origin.',
    );
  });
});
