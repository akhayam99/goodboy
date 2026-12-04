import type { ChildClosing, ResultChangedFile, ResultRemote } from '@goodboy/core/auto';
import type { AutoAttempt, AutoDelegation, AutoTree } from '@goodboy/db';
import type { ChildTurnEnded } from '../ports';
import type { AgentVerbContext } from '../verbContext';

export type Context = {
  readonly ctx: AgentVerbContext;
  readonly ended: ChildTurnEnded;
  readonly tree: AutoTree;
  readonly delegation: AutoDelegation;
  readonly attempt: AutoAttempt;
  readonly closing: ChildClosing;
};

export type Attribution = Readonly<{
  changedFiles: ReadonlyArray<ResultChangedFile>;
  changedLines: number | null;
  hasReadOnlyViolation: boolean;
  remote: ResultRemote | null;
  endHead: string | null;
  refusal: string | null;
}>;

export type ReviseParams = Context & {
  readonly attribution: Attribution;
};
