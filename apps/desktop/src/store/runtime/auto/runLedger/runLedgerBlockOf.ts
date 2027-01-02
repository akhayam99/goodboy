import { browserAskQuestion } from '../browser/browserAskQuestion';
import {
  carriedRequestOf,
  isAutoNoteCode,
  isRefusalPayload,
  isUserPayload,
  runLedgerOf,
  storedResultOf,
  type RunLedgerDone,
  type RunLedgerRefusal,
  type RunLedgerStep,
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
import { isStepOwedOf } from '../../../../features/auto/isStepOwedOf';
import { decidedVoicesOf } from '../../outsideText/decidedVoicesOf';
import { quotedTextsIn } from '../../outsideText/quotedTextsIn';
import { readLeadPlan } from '../plan/readLeadPlan';
import { runLedgerStepStateOf } from './runLedgerStepStateOf';

export type RunLedgerBlockOfParams = Readonly<{
  db: Database;
  tree: Pick<AutoTree, 'id' | 'sessionId' | 'rootAgentId'>;
  delegations?: ReadonlyArray<AutoDelegation>;
  currentRowIds?: ReadonlyArray<string>;
}>;

type DoneParams = {
  readonly db: Database;
  readonly delegation: AutoDelegation;
};

const doneTitleOf = ({ delegation }: Pick<DoneParams, 'delegation'>): string => {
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
  const outcome = isStepOwedOf({ delegation }) ? 'not finished' : (delegation.outcome ?? 'settled');
  return {
    delegationId: delegation.id,
    role: delegation.role,
    title: doneTitleOf({ delegation }),
    outcome: said === '' ? outcome : `${outcome}: ${said}`,
    artifactIds: result?.artifacts.map((artifact) => artifact.id) ?? [],
  };
};

type DecisionLine = {
  readonly number: number;
  readonly text: string;
};

const decisionLineOf = ({ number, text }: DecisionLine): string => `D${number} ${text}`;

export const runLedgerBlockOf = async ({
  db,
  tree,
  delegations,
  currentRowIds = [],
}: RunLedgerBlockOfParams): Promise<string> => {
  const all = delegations ?? (await listAutoDelegations({ db, treeId: tree.id }));
  const own = all;
  const outbox = await listAutoOutbox({ db, treeId: tree.id });
  const asked = outbox.filter(
    (row) =>
      row.kind === 'user' &&
      isUserPayload(row.payload) &&
      (row.payload.origin === undefined || row.payload.origin === 'operator'),
  );
  const [goalRow] = asked;
  const goal =
    goalRow !== undefined &&
    isUserPayload(goalRow.payload) &&
    !currentRowIds.includes(String(goalRow.id))
      ? carriedRequestOf({ payload: goalRow.payload })
      : '';
  const record = await readLeadPlan({ db, tree });
  const steps: ReadonlyArray<RunLedgerStep> =
    record === null
      ? []
      : [
          ...record.plan.steps.map((step): RunLedgerStep => ({
            id: step.id,
            title: step.title,
            state: runLedgerStepStateOf({ stepId: step.id, delegations: own }),
          })),
          ...(record.plan.dropped ?? []).map((entry): RunLedgerStep => ({
            id: entry.id,
            title: entry.title,
            state: 'dropped',
          })),
        ];
  const settled = own.filter((delegation) => delegation.state === 'settled');
  const done = await Promise.all(settled.map((delegation) => doneEntryOf({ db, delegation })));
  const { own: ruled, noted } = decidedVoicesOf({
    decisions: await listSessionDecisions({ db, sessionId: tree.sessionId }),
    texts: quotedTextsIn({
      texts: outbox.flatMap((row) =>
        isUserPayload(row.payload) ? [carriedRequestOf({ payload: row.payload })] : [],
      ),
    }),
  });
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
          ? [
              browserAskQuestion.askIdOf({ questionId: asking?.questionId ?? null }) === null
                ? `${delegation.id} asks: ${question}`
                : `${delegation.id} waits for the person's yes on their screen: ${question}`,
            ]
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
    isGoalOld: asked.length > 1,
    steps,
    done,
    decided: ruled.map(decisionLineOf),
    noted: noted.map(decisionLineOf),
    open,
    refused: refused,
  });
};
