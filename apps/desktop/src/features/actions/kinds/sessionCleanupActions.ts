import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import type { ActionDefinition } from '../types';
import { cleanUpRefusalOf } from './cleanUpRefusalOf';
import { mergedMountsOf } from './mergedMountsOf';
import type { SessionFacts } from './session';

const CLEAN_UP_MERGED_MIN_BRANCHES = 2;

type Params = {
  readonly facts: SessionFacts;
};

const cleanUpLabelOf = ({ facts }: Params): string =>
  `Delete ${facts.mergedMountIds.length} folders and branches`;

export const SESSION_CLEANUP_ACTIONS: ReadonlyArray<ActionDefinition<SessionFacts>> = [
  {
    id: 'session.cleanUpMerged',
    label: cleanUpLabelOf,
    description: ({ facts }) => `${facts.mergedMountIds.length} merged branches`,
    icon: CONCEPT_ICONS.delete,
    group: 'danger',
    placement: 'palette',
    when: ({ facts }) =>
      !facts.isArchived && facts.mergedMountIds.length >= CLEAN_UP_MERGED_MIN_BRANCHES,
    slot: () => 'inline',
    pendingLabel: () => 'Deleting…',
    confirm: ({ facts }) => ({
      title: `${cleanUpLabelOf({ facts })}?`,
      description: 'Each branch is merged.',
      notes: ['A branch with uncommitted or unpushed work stays, and says why.'],
      confirmLabel: 'Delete',
      role: 'danger',
      goes: 'The folder and the local branch of each one',
      stays: 'The pull requests, and any branch holding work',
      items: facts.mergedBranches,
    }),
    run: async ({ facts, env }) => {
      const refusals: Array<string> = [];
      const mounts = mergedMountsOf({ state: env.getState(), sessionId: facts.sessionId });
      for (const mount of mounts) {
        if (!facts.mergedMountIds.includes(mount.mountId)) {
          continue;
        }
        const outcome = await env.getState().runAfterMergeCleanup({
          sessionId: facts.sessionId,
          mountId: mount.mountId,
          expectedBranch: mount.branch,
          mergedHeadSha: mount.mergedHeadSha,
          isRequested: true,
          isRemovalRequired: true,
        });
        if (outcome.kind !== 'deleted') {
          refusals.push(cleanUpRefusalOf({ outcome, label: mount.label }));
        }
      }
      if (refusals.length > 0) {
        throw new Error(refusals.join(' '));
      }
    },
  },
];
