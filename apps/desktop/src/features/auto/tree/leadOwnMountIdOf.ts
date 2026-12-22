type Params = {
  readonly mountIds: ReadonlyArray<string>;
};

export const leadOwnMountIdOf = ({ mountIds }: Params): string | null =>
  mountIds.length === 1 ? (mountIds[0] ?? null) : null;
