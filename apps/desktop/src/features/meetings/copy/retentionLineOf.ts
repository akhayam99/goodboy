type Params = {
  readonly deletedOn: string;
};

export const retentionLineOf = ({ deletedOn }: Params): string => `Deleted on ${deletedOn}`;
