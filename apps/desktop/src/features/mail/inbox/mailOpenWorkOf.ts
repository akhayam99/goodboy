import type { MailWorkRef } from '../rules/mailRuleTypes';

type Params = { readonly links: ReadonlyArray<string> };

const ITEM_URL =
  /^https:\/\/(github|gitlab)\.com\/([\w.-]{1,100}\/[\w.-]{1,100})\/(?:-\/)?(pull|issues|merge_requests)\/(\d{1,9})\b/;

export const mailOpenWorkOf = ({ links }: Params): ReadonlyArray<MailWorkRef> => {
  const items = new Map<string, Set<string>>();
  for (const link of links) {
    const [sessionId = '', identifier = '', url = ''] = link.split('\n');
    const found = ITEM_URL.exec(url);
    const mark = found?.[3] === 'merge_requests' ? '!' : '#';
    const fromUrl =
      found === null ? [] : [`${found[1] ?? ''}:${found[2] ?? ''}${mark}${found[4] ?? ''}`];
    const known = items.get(sessionId) ?? new Set<string>();
    for (const item of [identifier, ...fromUrl]) {
      if (item !== '') {
        known.add(item);
      }
    }
    items.set(sessionId, known);
  }
  return [...items].map(([sessionId, known]) => ({ sessionId, items: [...known] }));
};
