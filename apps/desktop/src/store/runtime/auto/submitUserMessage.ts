import {
  EMPTY_USER_FACTS,
  isResultsPayload,
  isUsableMount,
  storedResultOf,
  waitingPlanOf,
  type UserFacts,
  type UserOrigin,
  type UserPayload,
} from '@goodboy/core/auto';
import { ownWordsOf } from '@goodboy/core/ownWordsOf';
import { AUTO_BRANCH_MERGED_REASON } from '@goodboy/core/auto/branch-merged-reason';
import {
  getAutoOutboxByJoinKey,
  getAutoTree,
  insertAutoOutboxStatement,
  listAutoOutbox,
  type AutoTree,
} from '@goodboy/db';
import { brandId, type AutoOutboxId, type MessageAttachment } from '@goodboy/types';
import { finishedMountsOf } from './branchFacts/finishedMountsOf';
import { isMergedWaivedOf } from './branchFacts/isMergedWaivedOf';
import { liftRunHoldStatement } from '../runGuide/liftRunHoldStatement';
import { isArtifactReferenced } from './ambiguity/isArtifactReferenced';
import { readSessionReach } from './level/readSessionReach';
import { isPlaceMount } from './mount/isPlaceMount';
import { treeArtifacts } from './treeArtifacts';
import type { AgentVerbContext } from './verbContext';

export type SubmitUserMessageParams = Readonly<{
  ctx: AgentVerbContext;
  treeId: AutoTree['id'];
  text: string;
  facts?: Partial<Pick<UserFacts, 'focusArtifactId' | 'attachedArtifacts' | 'explicitChange'>>;
  images?: ReadonlyArray<MessageAttachment>;
  permissionOnceAllows?: ReadonlyArray<string>;
  deliveryId?: string;
  origin?: UserOrigin;
  userText?: string;
  ownText?: string;
}>;

export type SubmitUserMessageOutcome =
  | Readonly<{ kind: 'queued'; rowId: string; isRepeat?: boolean; isHeld?: boolean }>
  | Readonly<{ kind: 'lost' }>;

type JoinKeyParams = Readonly<{
  rowId: string;
  deliveryId: string | undefined;
}>;

const joinKeyOf = ({ rowId, deliveryId }: JoinKeyParams): string => `user:${deliveryId ?? rowId}`;

type HeldParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly origin: UserOrigin | undefined;
};

type HeldEnd = Required<Pick<UserPayload, 'endedAs' | 'endedNumbers'>>;

const endHeldOf = async ({ ctx, tree, origin }: HeldParams): Promise<HeldEnd | null> => {
  if (origin !== undefined && origin !== 'operator') {
    return null;
  }
  const mounts = (await ctx.ports.loadMounts({ sessionId: tree.sessionId })).filter(
    (mount) => isUsableMount({ mount }) && !isPlaceMount({ mount }),
  );
  if (mounts.length === 0) {
    return null;
  }
  const finished = await finishedMountsOf({
    ports: ctx.ports,
    sessionId: tree.sessionId,
    mounts,
  });
  if (finished.length < mounts.length) {
    return null;
  }
  if (await isMergedWaivedOf({ db: ctx.db, tree })) {
    return null;
  }
  return {
    endedAs: finished.some(({ end }) => end.state === 'merged') ? 'merged' : 'closed',
    endedNumbers: [...new Set(finished.map(({ end }) => end.number))],
  };
};

const MAX_ATTEMPTS = 3;
const ABORT_GENERATION = 'submit_generation';
const ABORT_ALREADY_SAVED = 'submit_already_saved';

type FactsParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly given: SubmitUserMessageParams['facts'];
  readonly origin: UserOrigin | undefined;
  readonly text: string;
  readonly ownText: string;
};

const factsOf = async ({
  ctx,
  tree,
  given,
  origin,
  text,
  ownText,
}: FactsParams): Promise<UserFacts> => {
  const entries = await treeArtifacts({ db: ctx.db, treeId: tree.id });
  const live = entries.filter(
    (entry) => entry.status === 'active' && entry.openReviseDelegationId === null,
  );
  const results = (await listAutoOutbox({ db: ctx.db, treeId: tree.id })).filter(
    (row) => row.kind === 'results' && row.generation === tree.generation,
  );
  const last = results[results.length - 1]?.payload;
  const lastArtifactIds = isResultsPayload(last)
    ? last.results.flatMap(
        (value) => storedResultOf({ value })?.artifacts.map((artifact) => artifact.id) ?? [],
      )
    : [];
  const focus = given?.focusArtifactId ?? null;
  const attached = given?.attachedArtifacts ?? [];
  const isBare = focus === null && attached.length === 0;
  const explicit = given?.explicitChange ?? null;
  const isOwnerWords = (origin === undefined || origin === 'operator') && ownText !== '';
  const waiting =
    isBare && explicit === null && isOwnerWords
      ? waitingPlanOf({
          entries,
          level: (await readSessionReach({ db: ctx.db, sessionId: tree.sessionId })).level,
        })
      : null;
  const hasFact = focus !== null || attached.length > 0 || explicit !== null || waiting !== null;
  return {
    ...EMPTY_USER_FACTS,
    focusArtifactId: focus,
    attachedArtifacts: attached,
    explicitChange: explicit,
    waitingPlan: waiting,
    lastResultArtifactIds: lastArtifactIds,
    isAmbiguous: !hasFact && live.length > 1 && isArtifactReferenced({ text, artifacts: live }),
  };
};

export const submitUserMessage = async ({
  ctx,
  treeId,
  text,
  facts,
  images = [],
  permissionOnceAllows = [],
  deliveryId,
  origin,
  userText,
  ownText,
}: SubmitUserMessageParams): Promise<SubmitUserMessageOutcome> => {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const tree = await getAutoTree({ db: ctx.db, treeId });
    if (tree === null) {
      return { kind: 'lost' };
    }
    if (deliveryId !== undefined) {
      const existing = await getAutoOutboxByJoinKey({
        db: ctx.db,
        treeId,
        joinKey: joinKeyOf({ rowId: deliveryId, deliveryId }),
      });
      if (existing !== null) {
        return { kind: 'queued', rowId: existing.id, isRepeat: true };
      }
    }
    const rowId = ctx.ports.newId();
    const held = await endHeldOf({ ctx, tree, origin });
    const isHeld = held !== null;
    const outcome = await ctx.db.transaction({
      statements: [
        {
          sql: 'SELECT 1 FROM auto_trees WHERE id = ? AND generation = ?',
          params: [treeId, tree.generation],
          abortWhen: 'noRows',
          abortCode: ABORT_GENERATION,
        },
        insertAutoOutboxStatement({
          outbox: {
            id: brandId<AutoOutboxId>({ value: rowId }),
            treeId,
            generation: tree.generation,
            kind: 'user',
            joinKey: joinKeyOf({ rowId, deliveryId }),
            payload: {
              kind: 'user',
              text,
              facts: await factsOf({
                ctx,
                tree,
                given: facts,
                origin,
                text,
                ownText: ownText ?? ownWordsOf({ text: userText ?? text }),
              }),
              ...(images.length > 0 && { images }),
              ...(permissionOnceAllows.length > 0 && { permissionOnceAllows }),
              ...(origin !== undefined && { origin }),
              ...(userText !== undefined && { userText }),
              ...(ownText !== undefined && { ownText }),
              ...(held !== null && held),
            },
            nowMs: ctx.now(),
            ...(isHeld && { droppedReason: AUTO_BRANCH_MERGED_REASON }),
          },
        }),
        ...(isHeld ? [] : [liftRunHoldStatement({ treeId })]),
        {
          sql: 'SELECT 1 FROM auto_outbox WHERE id = ?',
          params: [rowId],
          abortWhen: 'noRows',
          abortCode: ABORT_ALREADY_SAVED,
        },
      ],
    });
    if (outcome.status === 'committed') {
      return { kind: 'queued', rowId, ...(isHeld && { isHeld: true }) };
    }
  }
  return { kind: 'lost' };
};
