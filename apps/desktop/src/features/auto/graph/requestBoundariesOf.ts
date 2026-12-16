import type { AutoReadMessage } from '../../../store/slices/auto-view/state';

type Params = {
  readonly messages: ReadonlyArray<AutoReadMessage> | undefined;
};

export const requestBoundariesOf = ({ messages }: Params): ReadonlyArray<number> =>
  [...(messages ?? [])].map((message) => message.createdAt).sort((first, second) => first - second);
