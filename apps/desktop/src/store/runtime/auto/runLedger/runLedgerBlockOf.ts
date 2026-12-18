import {
  AUTO_RUN_LEDGER_REFUSED_MAX,
  isAutoNoteCode,
  isRefusalPayload,
  isUserPayload,
  runLedgerOf,
  storedResultOf,
  type RunLedgerDone,
  type RunLedgerRefusal,
  type RunLedgerStep,
  type RunLedgerStepState,
} from '@goodboy/core/auto';
import {
  listAutoAttemptsOfDelegation,
  listAutoDelegations,
  listAutoOutbox,
  listSessionDecisions,
  type AutoDelegation,
  type AutoTree,
  type Database,
} from '@goodboy/db';
import { readLeadPlan } from '../plan/readLeadPlan';

export type RunLedgerBlockOfParams = Readonly<{
  db: Database;
  tree: Pick<AutoTree, 'id' | 'sessionId' | 'rootAgentId'>;
  delegations?: ReadonlyArray<AutoDelegation>;
  currentRowIds?: ReadonlyArray<string>;
}>;

type StepStateParams = {
  readonly stepId: string;
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

const stepStateOf = ({ stepId, delegations }: StepStateParams): RunLedgerStepState => {
  const own = delegations.filter(
    (delegation) =>
      delegation.request['step'] === stepId &&
      typeof delegation.request['planRevision'] === 'number',
  );
  if (own.length === 0) {
    return 'not started';
  }
  if (own.some((delegation) => delegation.state !== 'settled')) {
    return 'running';
  }
  return own.some((delegation) => delegation.outcome === 'completed') ? 'done' : 'blocked';
};

type DoneParams = {
  readonly db: Database;
  readonly delegation: AutoDelegation;
};

const titleOf = ({ delegation }: Pick<DoneParams, 'delegation'>): string => {
  const title = delegation.request['title'];
  const task = delegation.request['task'];
  if (typeof title === 'string' && title !== '') {
    return title;
  }
  return typeof task === 'string' ? task : '';
};

const doneEntryOf = async ({ db, delegation }: DoneParams): Promise<RunLedgerDone> => {
  const attempts = await listAutoAttemptsOfDelegation({ db, delegationId: delegation.id });
  const result = [...attempts]
    .reverse()
    .map((attempt) => storedResultOf({ value: attempt.resultSnapshot }))
    .find((stored) => stored !== null);
  const said = result?.declared.summary ?? '';
  const outcome = delegation.outcome ?? 'settled';
  return {
    delegationId: delegation.id,
    role: delegation.role,
    title: titleOf({ delegation }),
    outcome: said === '' ? outcome : `${outcome}: ${said}`,
    artifactIds: result?.artifacts.map((artifact) => artifact.id) ?? [],
  };
};

export const runLedgerBlockOf = async ({
  db,
  tree,
  delegations,
  currentRowIds = [],
}: RunLedgerBlockOfParams): Promise<string> => {
  const all = delegations ?? (await listAutoDelegations({ db, treeId: tree.id }));
  const own = all;
  const outbox = await listAutoOutbox({ db, treeId: tree.id });
  const goalRow = outbox.find(
    (row) =>
      row.kind === 'user' &&
      isUserPayload(row.payload) &&
      (row.payload.origin === undefined || row.payload.origin === 'operator'),
  );
  const goal =
    goalRow !== undefined &&
    isUserPayload(goalRow.payload) &&
    !currentRowIds.includes(String(goalRow.id))
      ? (goalRow.payload.userText ?? goalRow.payload.text)
      : '';
  const record = await readLeadPlan({ db, tree });
  const steps: ReadonlyArray<RunLedgerStep> =
    record === null
      ? []
      : [
          ...record.plan.steps.map((step): RunLedgerStep => ({
            id: step.id,
            title: step.title,
            state: stepStateOf({ stepId: step.id, delegations: own }),
          })),
          ...(record.plan.dropped ?? []).map((entry): RunLedgerStep => ({
            id: entry.id,
            title: entry.title,
            state: 'dropped',
          })),
        ];
  const settled = own.filter((delegation) => delegation.state === 'settled');
  const done = await Promise.all(settled.map((delegation) => doneEntryOf({ db, delegation })));
  const decided = (await listSessionDecisions({ db, sessionId: tree.sessionId }))
    .filter((decision) => decision.status === 'active')
    .map((decision) => `D${decision.number} ${decision.text}`);
  const paused = own.filter((delegation) => delegation.state === 'paused');
  const open = (
    await Promise.all(
      paused.map(async (delegation): Promise<ReadonlyArray<string>> => {
        const attempts = await listAutoAttemptsOfDelegation({ db, delegationId: delegation.id });
        const asking = [...attempts].reverse().find((attempt) => attempt.questionId !== null);
        const snapshot = asking?.resultSnapshot;
        const question =
          typeof snapshot === 'object' && snapshot !== null && 'question' in snapshot
            ? snapshot.question
            : null;
        return typeof question === 'string' && question !== ''
          ? [`${delegation.id} asks: ${question}`]
          : [];
      }),
    )
  ).flat();
  const refused = outbox.flatMap((row): ReadonlyArray<RunLedgerRefusal> => {
    if (
      !isRefusalPayload(row.payload) ||
      isAutoNoteCode({ code: row.payload.code }) ||
      row.payload.isPartial === true ||
      row.payload.isAcknowledged === true
    ) {
      return [];
    }
    return [{ code: row.payload.code, action: row.payload.action, text: row.payload.text }];
  });
  return runLedgerOf({
    goal,
    steps,
    done,
    decided,
    open,
    refused: refused.slice(-AUTO_RUN_LEDGER_REFUSED_MAX),
  });
};
