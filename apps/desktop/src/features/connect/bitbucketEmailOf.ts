type Params = {
  readonly account: string;
};

export const bitbucketEmailOf = ({ account }: Params): string => {
  const text = account.trim();
  return text.includes('@') ? text : '';
};
