import {
  AUTO_WITHDRAWN_REASON,
  attachmentStateOf,
  autoBudgetOf,
  AUTO_NOTED_CODE,
  isRefusalPayload,
  isUserPayload,
  mountNoteOf,
} from '@goodboy/core/auto';
import { AUTO_BRANCH_MERGED_REASON } from '@goodboy/core/auto/branch-merged-reason';
import {
  listAutoArtifactLedger,
  listAutoDelegations,
  listAutoGrantsOfTree,
  listAutoLaunchSnapshotsOfTree,
  listAutoOutbox,
  listAutoTreesOfSession,
  listGoneAutoChildIds,
  readAutoRunSlots,
  readAutoTreeSpend,
  readFirstUserText,
  type AutoOutboxRow,
  type AutoTree,
  type Database,
} from '@goodboy/db';
import { listUnansweredRequests } from '@goodboy/db/unanswered-request';
import type { SessionId } from '@goodboy/types';
import { delegationClosedOf } from '../../../features/auto/delegationClosedOf';
import { mountReadiness } from '../project-mounts/prepareNewWorktree/mountReadiness';
import { readSessionReach } from '../../runtime/auto/level/readSessionReach';
import { readRunGuide } from '../../runtime/runGuide/readRunGuide';
import { readAttachmentLedger } from '../../runtime/auto/attachments/readAttachmentLedger';
import { userImagesOf } from '../../runtime/auto/userImagesOf';
import { deliveredResultsOf } from './deliveredResultsOf';
import { hiddenChildIdsOf } from './hiddenChildIdsOf';
import { presentDelegationsOf } from './presentDelegationsOf';
import { echoTextOf } from './echoTextOf';
import { noteTextOf } from './noteTextOf';
import { askTimesOf } from './askTimesOf';
import { readMessagesOf } from './readMessagesOf';
import { requestMessagesOf } from './requestMessagesOf';
import { breakerOf } from './breakerOf';
import { refusalsOf } from './refusalsOf';
import { sentChangeOf } from './sentChangeOf';
import type {
  AutoMergedHold,
  AutoMergedHoldMessage,
  AutoPendingMessage,
  AutoPendingRefusal,
  AutoTreeView,
} from './state';

type Params = {
  readonly db: Database;
  readonly sessionId: SessionId;
};

type PendingRefusalParams = {
  readonly tree: AutoTree;
  readonly pending: ReadonlyArray<AutoOutboxRow>;
};

const pendingRefusalOf = ({ tree, pending }: PendingRefusalParams): AutoPendingRefusal | null => {
  const latest = pending
    .filter(
      (row) =>
        row.state === 'pending' &&
        row.kind === 'refusal' &&
        row.generation === tree.generation &&
        isRefusalPayload(row.payload) &&
        row.payload.code !== AUTO_NOTED_CODE,
    )
    .sort((a, b) => b.createdAt - a.createdAt)[0];
  if (latest === undefined || !isRefusalPayload(latest.payload)) {
    return null;
  }
  const roles = latest.payload.roles ?? [];
  const mount = mountNoteOf({ value: latest.payload.mount });
  return {
    action: latest.payload.action,
    code: latest.payload.code,
    roles: roles.filter((role) => typeof role === 'string'),
    ...(mount === null ? {} : { mount }),
  };
};

type ShownMessageParams = {
  readonly tree: AutoTree;
  readonly row: AutoOutboxRow;
};

const isShownMessage = ({ tree, row }: ShownMessageParams): boolean => {
  if (row.state === 'pending') {
    return row.generation === tree.generation;
  }
  const isStopped = tree.phase === 'stopping' || tree.phase === 'stopped';
  return isStopped && row.state === 'dropped' && row.droppedReason === 'stopped';
};

const pendingMessagesOf = ({
  tree,
  pending,
}: PendingRefusalParams): ReadonlyArray<AutoPendingMessage> =>
  pending
    .filter((row) => row.kind === 'user' && isShownMessage({ tree, row }))
    .map((row) => ({
      rowId: String(row.id),
      createdAt: row.createdAt,
      text: isUserPayload(row.payload) ? row.payload.text : '',
      images: userImagesOf({ rows: [row] }),
      joinKey: row.joinKey,
      noteText: isUserPayload(row.payload) ? noteTextOf({ payload: row.payload }) : null,
    }));

type ClaimedParams = {
  readonly tree: AutoTree;
  readonly claimed: ReadonlyArray<AutoOutboxRow>;
};

const claimedMessagesOf = ({ tree, claimed }: ClaimedParams): ReadonlyArray<AutoPendingMessage> =>
  claimed
    .filter((row) => row.kind === 'user' && row.generation === tree.generation)
    .map((row) => ({
      rowId: String(row.id),
      createdAt: row.createdAt,
      text: echoTextOf({ payload: row.payload }),
      images: userImagesOf({ rows: [row] }),
    }));

const mergedHoldOf = ({ tree, pending }: PendingRefusalParams): AutoMergedHold | null => {
  const held = pending
    .filter(
      (row) =>
        row.kind === 'user' &&
        row.state === 'dropped' &&
        row.droppedReason === AUTO_BRANCH_MERGED_REASON &&
        row.generation === tree.generation,
    )
    .sort((a, b) => a.createdAt - b.createdAt);
  const payloads = held.flatMap((row) => (isUserPayload(row.payload) ? [row.payload] : []));
  if (payloads.length === 0) {
    return null;
  }
  return {
    messages: held.flatMap((row): ReadonlyArray<AutoMergedHoldMessage> =>
      isUserPayload(row.payload)
        ? [
            {
              rowId: String(row.id),
              text: row.payload.text,
              hasAttachments: userImagesOf({ rows: [row] }).length > 0,
            },
          ]
        : [],
    ),
    endedAs: payloads.some((payload) => payload.endedAs !== 'closed') ? 'merged' : 'closed',
    endedNumbers: payloads.at(-1)?.endedNumbers ?? [],
  };
};

const droppedMessageIdsOf = ({ tree, pending }: PendingRefusalParams): ReadonlyArray<string> =>
  pending
    .filter(
      (row) =>
        row.kind === 'user' &&
        row.state === 'dropped' &&
        row.droppedReason !== AUTO_WITHDRAWN_REASON &&
        !isShownMessage({ tree, row }),
    )
    .map((row) => String(row.id));

export const readAutoTreeViews = async ({
  db,
  sessionId,
}: Params): Promise<ReadonlyArray<AutoTreeView>> => {
  const trees = await listAutoTreesOfSession({ db, sessionId });
  if (trees.length === 0) {
    return [];
  }
  const { level } = await readSessionReach({ db, sessionId });
  return Promise.all(
    trees.map(async (tree): Promise<AutoTreeView> => {
      const [
        delegations,
        goneChildIds,
        artifacts,
        spend,
        pending,
        accepted,
        claimed,
        rootAsk,
        grantAsks,
        snapshots,
        runSlots,
        guide,
        ledger,
        unanswered,
      ] = await Promise.all([
        listAutoDelegations({ db, treeId: tree.id }),
        listGoneAutoChildIds({ db, treeId: tree.id, sessionId }),
        listAutoArtifactLedger({ db, treeId: tree.id }),
        readAutoTreeSpend({ db, treeId: tree.id }),
        listAutoOutbox({ db, treeId: tree.id, states: ['pending', 'dropped'] }),
        listAutoOutbox({ db, treeId: tree.id, states: ['accepted'] }),
        listAutoOutbox({ db, treeId: tree.id, states: ['claimed'] }),
        readFirstUserText({ db, agentId: tree.rootAgentId }),
        listAutoGrantsOfTree({ db, treeId: tree.id }),
        listAutoLaunchSnapshotsOfTree({ db, treeId: tree.id }),
        readAutoRunSlots({ db, treeId: tree.id }),
        readRunGuide({ db, treeId: tree.id }),
        readAttachmentLedger({ db, tree }),
        listUnansweredRequests({ db, treeId: tree.id }),
      ]);
      const discardedChildIds = delegations
        .filter((delegation) => delegationClosedOf({ delegation })?.as === 'discarded')
        .map((delegation) => delegation.childAgentId);
      const present = presentDelegationsOf({
        delegations,
        goneChildIds: new Set([...goneChildIds, ...discardedChildIds]),
      });
      return {
        tree,
        delegations: present,
        runSlots,
        preparingMountIds: mountReadiness.pendingIds(),
        hiddenChildIds: hiddenChildIdsOf({ delegations, present }),
        artifacts,
        budget: spend === null ? null : autoBudgetOf({ spend }),
        pendingRefusal: pendingRefusalOf({ tree, pending }),
        breaker:
          tree.phase === 'blocked'
            ? breakerOf({ tree, rows: await listAutoOutbox({ db, treeId: tree.id }) })
            : null,
        refusals: refusalsOf({ rows: [...pending, ...claimed, ...accepted] }),
        hold:
          guide?.check === 'held'
            ? {
                reason: guide.holdReason,
                suggestion: guide.holdSuggestion?.name ?? null,
                suggestionId: guide.holdSuggestion?.id ?? null,
              }
            : null,
        guide:
          guide === null
            ? null
            : {
                workflowId: guide.workflowId,
                name: guide.name,
                check: guide.check,
                steps: guide.steps,
                deviations: guide.deviations,
              },
        mergedHold: mergedHoldOf({ tree, pending }),
        pendingMessages: pendingMessagesOf({ tree, pending }),
        claimedMessages: claimedMessagesOf({ tree, claimed }),
        readMessages: readMessagesOf({ tree, accepted, delegations }),
        requests: requestMessagesOf({ accepted }),
        askTimes: askTimesOf({ tree, rows: [...pending, ...accepted] }),
        sentChange: sentChangeOf({ tree, rows: [...pending, ...claimed, ...accepted] }),
        droppedMessageIds: droppedMessageIdsOf({ tree, pending }),
        deliveredResults: deliveredResultsOf({ accepted }),
        rootAsk,
        level,
        unanswered,
        grantAsks,
        attachments: ledger.candidates.map((attachment) => ({
          id: attachment.id,
          fileName: attachment.fileName,
          state: attachmentStateOf({
            attachment,
            resolvedIds: ledger.resolvedIds,
            plannedIds: ledger.plannedIds,
          }),
        })),
        launchSnapshots: Object.fromEntries(
          snapshots.map((row) => [String(row.delegationId), row.launchSnapshot]),
        ),
      };
    }),
  );
};
