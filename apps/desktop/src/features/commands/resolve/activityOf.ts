type Params = {
  readonly iso: string | null | undefined;
};

export const activityOf = ({ iso }: Params): number => {
  const at = iso == null ? Number.NaN : Date.parse(iso);
  return Number.isNaN(at) ? 0 : at;
};
