type Params = {
  readonly json: string;
};

export const reportDecisionsOf = ({ json }: Params): ReadonlyArray<string> => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) {
    return [];
  }
  const items: ReadonlyArray<unknown> = parsed;
  return items.flatMap((item) => (typeof item === 'string' && item.trim() !== '' ? [item] : []));
};
