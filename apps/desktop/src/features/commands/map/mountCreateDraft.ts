import { formatError } from '@goodboy/ui';
import { pullRequestPrefillOf } from '../../branch/pullRequestPrefillOf';
import { listBranchCommits } from '../../worktree/worktree';
import type { AnyVoiceCommand } from '../voiceCommand';
import { freshMountTargetOf } from './freshMountTargetOf';
import { mountActionCommand } from './mountActionCommand';
import { mountLabelOf } from './mountLabelOf';
import { mountOwnerOf } from './mountOwnerOf';
import { mountStatusPrintOf } from './mountStatusPrintOf';
import { mountTargetOf } from './mountTargetOf';
import { SEEN_CHANGED } from './seenChanged';
import { seenTextOf } from './seenTextOf';

const GONE = 'That branch is no longer in the session.';
const ONLY_GITHUB = 'A draft by voice works on GitHub only.';

const FORM = mountActionCommand({
  actionId: 'mount.createPullRequest',
  verb: 'Push and create a draft pull request for',
  effect: 'host',
  risk: 'confirm',
  phrases: {
    it: ['crea la PR in bozza', 'apri la pull request in draft'],
    en: ['create the pull request as a draft', 'open a draft PR for fix/webhooks'],
  },
});

export const MOUNT_CREATE_DRAFT: AnyVoiceCommand = {
  ...FORM,
  id: 'mount.createDraft',
  verb: 'Create draft',
  source: { kind: 'store' },
  pre: ({ args, state }) => {
    const { mount } = args;
    const target = typeof mount === 'string' ? mountTargetOf({ state, mountId: mount }) : null;
    const host = target?.remoteKind ?? null;
    return host !== null && host !== 'github' ? { reason: ONLY_GITHUB } : FORM.pre({ args, state });
  },
  run: async ({ args, env, seen }) => {
    const { mount: mountId } = args;
    const owner =
      typeof mountId === 'string' ? mountOwnerOf({ state: env.getState(), mountId }) : null;
    if (typeof mountId !== 'string' || owner === null) {
      return { isOk: false, reason: GONE };
    }
    const { sessionId, view } = owner;
    const target = await freshMountTargetOf({ state: env.getState(), mountId });
    if (target?.remoteKind !== 'github') {
      return { isOk: false, reason: target === null ? GONE : ONLY_GITHUB };
    }
    if (seenTextOf({ seen, name: 'status' }) !== mountStatusPrintOf({ status: target.status })) {
      return { isOk: false, reason: SEEN_CHANGED };
    }
    try {
      const commits =
        view.worktreePath === null
          ? []
          : await listBranchCommits(view.worktreePath, view.baseBranch ?? null);
      const state = env.getState();
      const tasks = state.sessionExternalTasks[sessionId] ?? [];
      const prefill = pullRequestPrefillOf({
        commits,
        tasks,
        projectId: view.projectId,
        branch: view.branch,
      });
      const created = await state.createPrForSession({
        sessionId,
        mountId: view.id,
        title: prefill.title === '' ? mountLabelOf({ state, mountId }) : prefill.title,
        body: prefill.body,
        draft: true,
      });
      return {
        isOk: true,
        touched:
          view.repoSlug == null || created.number === null
            ? []
            : [{ kind: 'pullRequest', id: `${view.repoSlug}#${created.number}` }],
      };
    } catch (error) {
      return { isOk: false, reason: formatError(error) };
    }
  },
};
