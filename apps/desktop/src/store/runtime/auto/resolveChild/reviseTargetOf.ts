import {
  isLeadPlanOwner,
  parseAutoDelegationRole,
  type AutoDelegationRole,
  type DelegateChildSpec,
  type KickoffRevise,
} from '@goodboy/core/auto';
import {
  getAutoArtifact,
  getAutoDelegation,
  listArtifactRevisions,
  readAutoArtifactLiveState,
  type AutoTree,
} from '@goodboy/db';
import { brandId, type AgentId, type ArtifactId } from '@goodboy/types';
import { textFieldOf } from '../../../../shared/utils/textFieldOf';
import type { AgentVerbContext } from '../verbContext';
import type { ResolvedDelegateChild } from './resolvedDelegateChild';
import { refuse } from './refuse';
import { userWordsOf } from './userWordsOf';

type ReviseTargetParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly child: DelegateChildSpec;
  readonly slot: number;
};

export type ReviseTarget = Readonly<{
  role: AutoDelegationRole;
  agentId: AgentId;
  artifactId: ArtifactId;
  expectedRevision: number;
  producerMountId: string | null;
  producerRouting: Readonly<Record<string, unknown>>;
  revise: KickoffRevise;
  note: string | null;
}>;

export const reviseTargetOf = async ({
  ctx,
  tree,
  child,
  slot,
}: ReviseTargetParams): Promise<ReviseTarget | ResolvedDelegateChild> => {
  const revises = child.revises;
  if (revises === null) {
    return refuse({
      slot,
      code: 'spec_invalid',
      message:
        '"revises" names no artifact. Name the artifact and its latest version, or drop "revises".',
    });
  }
  const artifactId = brandId<ArtifactId>({ value: revises.artifactId });
  const registered = await getAutoArtifact({ db: ctx.db, artifactId });
  if (registered !== null && isLeadPlanOwner({ ownerDelegationId: registered.ownerDelegationId })) {
    return refuse({
      slot,
      code: 'spec_invalid',
      message: `${revises.artifactId} is your own plan. Change it with a plan patch, never with "revises". Nothing was started`,
    });
  }
  const live = await readAutoArtifactLiveState({ db: ctx.db, artifactId });
  if (registered === null || registered.treeId !== tree.id || live === null) {
    return refuse({
      slot,
      code: 'artifact_unknown',
      message:
        '"revises" names an artifact that is not in this conversation. Use an artifact id from your artifacts list, or drop "revises".',
    });
  }
  const role = parseAutoDelegationRole({ role: registered.ownerRole });
  if (role === null) {
    return refuse({
      slot,
      code: 'role_unknown',
      message:
        'the artifact in "revises" belongs to no role you can hand work to. Drop "revises" and send new work.',
    });
  }
  const roleNote =
    child.role === null || child.role === role
      ? null
      : `child ${slot + 1}: a revise goes to ${role}, the job that made the artifact, so it was started as ${role}, you wrote ${child.role}`;
  const expectedRevision = live.revision;
  const staleNote =
    revises.expectedRevision === null || revises.expectedRevision === live.revision
      ? null
      : `child ${slot + 1}: the artifact ${revises.artifactId} was at version ${live.revision}, not ${revises.expectedRevision}, so the revise was applied to version ${live.revision}`;
  const notes = [staleNote, roleNote].filter((line): line is string => line !== null);
  const producer = await getAutoDelegation({
    db: ctx.db,
    delegationId: registered.ownerDelegationId,
  });
  const words = await userWordsOf({ ctx, tree, rowIds: child.changeFrom });
  if (words.isUnknown) {
    return refuse({
      slot,
      code: 'spec_invalid',
      message:
        '"changeFrom" names a message that is not in this conversation. Use a message id from your recent exchanges, or drop "changeFrom".',
    });
  }
  const history = (await listArtifactRevisions({ db: ctx.db, artifactId }))
    .slice(0, 3)
    .map((entry) => ({ revision: entry.revision, author: entry.author, ask: entry.ask }));
  return {
    role,
    agentId: registered.ownerAgentId,
    artifactId,
    expectedRevision,
    producerMountId:
      producer === null ? null : textFieldOf({ source: producer.target, key: 'mountId' }),
    producerRouting: producer?.routing ?? {},
    note: notes.length === 0 ? null : notes.join('. '),
    revise: {
      artifactId: revises.artifactId,
      kind: registered.kind,
      title: live.title,
      revision: live.revision,
      body: live.sourceText,
      userWords: words.words,
      autoReading: child.task === '' ? null : child.task,
      history,
    },
  };
};
