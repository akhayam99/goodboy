import type {
  ChildClosing,
  ResultChangedFile,
  ResultRemote,
  ResultSetAside,
} from '@goodboy/core/auto';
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
  readonly hasOpenAsk: boolean;
};

export type Attribution = Readonly<{
  changedFiles: ReadonlyArray<ResultChangedFile>;
  changedLines: number | null;
  setAside: ResultSetAside | null;
  remote: ResultRemote | null;
  endHead: string | null;
  refusal: string | null;
}>;

export type ReviseParams = Context & {
  readonly attribution: Attribution;
};
