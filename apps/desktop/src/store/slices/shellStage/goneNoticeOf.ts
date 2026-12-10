type Params = {
  readonly count: number;
};

export const goneNoticeOf = ({ count }: Params): string =>
  count === 1
    ? 'A session was archived or deleted, so its pane closed.'
    : 'Some sessions were archived or deleted, so their panes closed.';
