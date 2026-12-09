type Params = {
  readonly name: string | null;
  readonly pid: number | null;
};

export const processCellTitle = ({ name, pid }: Params): string | undefined => {
  const parts = [name === null || name === '' ? '' : name, pid === null ? '' : String(pid)];
  const text = parts.filter((part) => part !== '').join(' ');
  return text === '' ? undefined : text;
};
