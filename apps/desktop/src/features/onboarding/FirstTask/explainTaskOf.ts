type Params = {
  readonly folderName: string;
};

export const explainTaskOf = ({ folderName }: Params): string =>
  `Explain how ${folderName} works. Change nothing.`;
