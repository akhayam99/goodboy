import type { AutoDelegation, AutoOutboxRow, AutoTree } from '@goodboy/db';
import { requestMessagesOf } from './requestMessagesOf';
import type { AutoReadMessage } from './state';

type Params = {
  readonly tree: AutoTree;
  readonly accepted: ReadonlyArray<AutoOutboxRow>;
  readonly delegations: ReadonlyArray<AutoDelegation>;
};

type OpenParams = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly atMs: number;
};

const isSentWhileAgentsWork = ({ delegations, atMs }: OpenParams): boolean =>
  delegations.some(
    (delegation) =>
      delegation.createdAt < atMs && (delegation.settledAt === null || delegation.settledAt > atMs),
  );

export const readMessagesOf = ({
  tree,
  accepted,
  delegations,
}: Params): ReadonlyArray<AutoReadMessage> => {
  const current = delegations.filter((delegation) => delegation.generation === tree.generation);
  return requestMessagesOf({ tree, accepted }).filter((message) =>
    isSentWhileAgentsWork({ delegations: current, atMs: message.createdAt }),
  );
};
