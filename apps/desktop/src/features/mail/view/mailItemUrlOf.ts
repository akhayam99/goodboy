type Params = { readonly item: string };

const ITEM = /^(github|gitlab):([\w.-]{1,100}\/[\w.-]{1,100})([#!])(\d{1,9})$/;

export const mailItemUrlOf = ({ item }: Params): string | null => {
  const found = ITEM.exec(item);
  if (found === null) {
    return null;
  }
  const [, host = '', repo = '', mark = '', number = ''] = found;
  if (host === 'github') {
    return `https://github.com/${repo}/issues/${number}`;
  }
  const path = mark === '!' ? 'merge_requests' : 'issues';
  return `https://gitlab.com/${repo}/-/${path}/${number}`;
};
