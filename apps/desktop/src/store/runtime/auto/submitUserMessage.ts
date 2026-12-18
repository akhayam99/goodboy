import {
  EMPTY_USER_FACTS,
  isResultsPayload,
  storedResultOf,
  waitingPlanOf,
  type UserFacts,
  type UserOrigin,
} from '@goodboy/core/auto';
import {
  getAutoOutboxByJoinKey,
  getAutoTree,
  insertAutoOutboxStatement,
  listAutoOutbox,
  type AutoTree,
} from '@goodboy/db';
import { brandId, type AutoOutboxId, type MessageAttachment } from '@goodboy/types';
import { liftRunHoldStatement } from '../runGuide/liftRunHoldStatement';
import { isArtifactReferenced } from './ambiguity/isArtifactReferenced';
import { readAutoLevel } from './level/readAutoLevel';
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
}>;

export type SubmitUserMessageOutcome =
  Readonly<{ kind: 'queued'; rowId: string; isRepeat?: boolean }> | Readonly<{ kind: 'lost' }>;

type JoinKeyParams = Readonly<{
  rowId: string;
  deliveryId: string | undefined;
}>;

const joinKeyOf = ({ rowId, deliveryId }: JoinKeyParams): string => `user:${deliveryId ?? rowId}`;

const MAX_ATTEMPTS = 3;
const ABORT_GENERATION = 'submit_generation';
const ABORT_ALREADY_SAVED = 'submit_already_saved';

type FactsParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly given: SubmitUserMessageParams['facts'];
  readonly origin: UserOrigin | undefined;
  readonly text: string;
};

const factsOf = async ({ ctx, tree, given, origin, text }: FactsParams): Promise<UserFacts> => {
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
  const isOwnerWords = origin === undefined || origin === 'operator';
  const waiting =
    isBare && explicit === null && isOwnerWords
      ? waitingPlanOf({
          entries,
          level: await readAutoLevel({ db: ctx.db, target: { sessionId: tree.sessionId } }),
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
              facts: await factsOf({ ctx, tree, given: facts, origin, text }),
              ...(images.length > 0 && { images }),
              ...(permissionOnceAllows.length > 0 && { permissionOnceAllows }),
              ...(origin !== undefined && { origin }),
              ...(userText !== undefined && { userText }),
            },
            nowMs: ctx.now(),
          },
        }),
        liftRunHoldStatement({ treeId }),
        {
          sql: 'SELECT 1 FROM auto_outbox WHERE id = ?',
          params: [rowId],
          abortWhen: 'noRows',
          abortCode: ABORT_ALREADY_SAVED,
        },
      ],
    });
    if (outcome.status === 'committed') {
      return { kind: 'queued', rowId };
    }
  }
  return { kind: 'lost' };
};
