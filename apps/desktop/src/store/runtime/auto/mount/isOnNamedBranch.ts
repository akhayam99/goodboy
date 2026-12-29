type Params = {
  readonly current: string;
  readonly named: string;
};

export const isOnNamedBranch = ({ current, named }: Params): boolean =>
  current === named ||
  current.endsWith(`/${named}`) ||
  current.endsWith(`/${named.replace(/\/+/g, '-')}`);
