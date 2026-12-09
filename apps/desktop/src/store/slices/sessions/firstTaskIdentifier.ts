type Params = {
  readonly taskIdentifiers: ReadonlyArray<string>;
};

export const firstTaskIdentifier = ({ taskIdentifiers }: Params): string | undefined =>
  taskIdentifiers.find((candidate) => candidate.trim() !== '')?.trim();
