import type { AutoTreeView } from '../../../store/slices/auto-view/state';

type Params = {
  readonly view: AutoTreeView;
};

export const userMessageTimesOf = ({ view }: Params): ReadonlyArray<number> =>
  [
    ...(view.askTimes ?? []),
    ...(view.readMessages ?? []).map((message) => message.createdAt),
    ...view.pendingMessages
      .filter((message) => message.noteText !== null)
      .map((message) => message.createdAt),
  ].sort((first, second) => first - second);
