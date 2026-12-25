import { mailItemPartsOf } from './mailItemPartsOf';

type Params = { readonly item: string };

export const mailItemUrlOf = ({ item }: Params): string | null => {
  const parts = mailItemPartsOf({ item });
  if (parts === null) {
    return null;
  }
  const { host, repo, mark, target } = parts;
  if (host === 'github') {
    return mark === '@'
      ? `https://github.com/${repo}/actions?query=${encodeURIComponent(`branch:${target}`)}`
      : `https://github.com/${repo}/issues/${target}`;
  }
  if (mark === '@') {
    return `https://gitlab.com/${repo}/-/pipelines?ref=${encodeURIComponent(target)}`;
  }
  const path = mark === '!' ? 'merge_requests' : 'issues';
  return `https://gitlab.com/${repo}/-/${path}/${target}`;
};
