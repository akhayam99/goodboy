type Params = {
  readonly iso: string | null | undefined;
};

export const epochOf = ({ iso }: Params): number | null => {
  const at = iso == null ? Number.NaN : Date.parse(iso);
  return Number.isFinite(at) ? at : null;
};
