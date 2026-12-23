type Params = {
  readonly said: string;
};

export const workspaceChangedLineOf = ({ said }: Params): string =>
  `You changed workspace, so “${said}” didn't run.`;
