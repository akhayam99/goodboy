type Params = {
  readonly key: string;
  readonly ids: ReadonlyArray<string>;
  readonly activeId: string | null;
};

export const switcherStepOf = ({ key, ids, activeId }: Params): string | 'field' | null => {
  if (ids.length === 0) {
    return null;
  }
  const index = activeId === null ? -1 : ids.indexOf(activeId);
  switch (key) {
    case 'ArrowDown':
      return ids[Math.min(index + 1, ids.length - 1)] ?? null;
    case 'ArrowUp':
      return index <= 0 ? 'field' : (ids[index - 1] ?? null);
    case 'Home':
      return ids[0] ?? null;
    case 'End':
      return ids.at(-1) ?? null;
    default:
      return null;
  }
};
