import type { AnsweredAsk } from '../../../features/permissions/askBatchOf';

type Params = {
  readonly held: ReadonlyArray<AnsweredAsk>;
  readonly hasCalledTool: boolean;
};

export const answersLeftOf = ({ held, hasCalledTool }: Params): ReadonlyArray<AnsweredAsk> =>
  hasCalledTool ? held.filter((ask) => ask.decision !== 'allow' || ask.scope !== 'once') : held;
