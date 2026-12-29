type Params = {
  readonly name: string;
};

const DROPPED_ENDS: ReadonlySet<string> = new Set(['.', ' ']);

export const openedNameOf = ({ name }: Params): string => {
  const file = name.split(':', 1)[0] ?? '';
  let end = file.length;
  while (end > 0 && DROPPED_ENDS.has(file.charAt(end - 1))) {
    end -= 1;
  }
  return file.slice(0, end);
};
