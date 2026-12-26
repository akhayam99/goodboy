type Params = { readonly item: string };

export type MailItemParts = {
  readonly host: 'github' | 'gitlab';
  readonly repo: string;
  readonly mark: string;
  readonly target: string;
};

const NAME = String.raw`[\w.-]{1,100}`;
const TARGET = String.raw`(?:([#!])(\d{1,9})|(@)([\w./-]{1,100}))$`;
const GITHUB = new RegExp(`^github:(${NAME}/${NAME})${TARGET}`);
const GITLAB = new RegExp(`^gitlab:(${NAME}(?:/${NAME}){1,10})${TARGET}`);

export const mailItemPartsOf = ({ item }: Params): MailItemParts | null => {
  const isGithub = item.startsWith('github:');
  const found = (isGithub ? GITHUB : GITLAB).exec(item);
  if (found === null) {
    return null;
  }
  const [, repo = '', mark, number, at, branch] = found;
  return {
    host: isGithub ? 'github' : 'gitlab',
    repo,
    mark: mark ?? at ?? '',
    target: number ?? branch ?? '',
  };
};
