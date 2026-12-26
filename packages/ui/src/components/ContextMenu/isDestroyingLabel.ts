type Params = {
  readonly label: string;
};

const DESTROYING_WORDS: ReadonlySet<string> = new Set([
  ...['delete', 'deleting', 'remove', 'removing', 'discard', 'discarding'],
  ...['erase', 'erasing', 'forget', 'drop', 'wipe'],
]);

export const isDestroyingLabel = ({ label }: Params): boolean => {
  const [first = ''] = label
    .trimStart()
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .split(/[^A-Za-z]/);
  return DESTROYING_WORDS.has(first.toLowerCase());
};
