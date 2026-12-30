type Params = {
  readonly commandId: string;
  readonly verb?: string | undefined;
};

type WordParams = {
  readonly word: string;
};

const spacedWordsOf = ({ word }: WordParams): string =>
  word.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();

export const commandNameOf = ({ commandId, verb }: Params): string => {
  const [object = '', action = ''] = commandId.split('.');
  const name = `${verb ?? spacedWordsOf({ word: action })} ${spacedWordsOf({ word: object })}`;
  const trimmed = name.trim();
  return `${trimmed.charAt(0).toUpperCase()}${trimmed.slice(1)}`;
};
