import type { OpenQuestion } from '@goodboy/types';
import type { SessionRun, SessionRunVerb } from './sessionRunsOf';

export type BranchRunNeed = Readonly<
  | { kind: 'answer'; question: OpenQuestion }
  | { kind: 'review' }
  | { kind: 'verb'; verb: SessionRunVerb }
>;

type Params = {
  readonly run: SessionRun;
  readonly questions: ReadonlyArray<OpenQuestion>;
};

type AskedParams = {
  readonly run: SessionRun;
  readonly question: OpenQuestion;
};

type VerbParams = {
  readonly verb: SessionRunVerb;
};

const isAskedByRun = ({ run, question }: AskedParams): boolean => {
  if (question.createdByAgentId !== undefined && run.agentIds.includes(question.createdByAgentId)) {
    return true;
  }
  return (
    run.open.kind === 'run' &&
    question.workflowRunId !== undefined &&
    question.workflowRunId === run.open.runId
  );
};

export const waitingQuestionOf = ({ run, questions }: Params): OpenQuestion | null => {
  const asked = questions
    .filter((question) => question.status === 'open' && isAskedByRun({ run, question }))
    .sort((first, second) => first.createdAt.localeCompare(second.createdAt));
  return asked.find((question) => question.isBlocking) ?? asked[0] ?? null;
};

const isContinueVerb = ({ verb }: VerbParams): boolean =>
  verb.kind === 'continue' || verb.kind === 'continueRun';

export const branchRunNeedOf = ({ run, questions }: Params): BranchRunNeed | null => {
  if (run.isArchived) {
    return null;
  }
  if (run.isWaiting) {
    const question = waitingQuestionOf({ run, questions });
    if (question !== null) {
      return { kind: 'answer', question };
    }
    if (run.verb !== null && isContinueVerb({ verb: run.verb })) {
      return { kind: 'verb', verb: run.verb };
    }
    return { kind: 'review' };
  }
  return run.verb === null ? null : { kind: 'verb', verb: run.verb };
};
