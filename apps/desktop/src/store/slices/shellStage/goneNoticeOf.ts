type Params = {
  readonly count: number;
};

export const goneNoticeOf = ({ count }: Params): string =>
  count === 1
    ? 'A session was deleted, so its pane closed.'
    : 'Some sessions were deleted, so their panes closed.';
