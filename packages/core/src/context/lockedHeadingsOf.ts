import type { ContextSlotAuthor } from '@goodboy/types';
import { leadSectionBodyOf } from './leadSectionBodyOf';
import { LEAD_SUMMARY_HEADINGS } from './slots';

type Version = Readonly<{
  value: string;
  author: ContextSlotAuthor;
}>;

type Params = {
  readonly current: string;
  readonly history: ReadonlyArray<Version>;
};

type OwnerParams = {
  readonly versions: ReadonlyArray<string>;
  readonly authors: ReadonlyArray<ContextSlotAuthor>;
  readonly heading: string;
};

const ownerOf = ({ versions, authors, heading }: OwnerParams): ContextSlotAuthor | null => {
  for (let index = 0; index < authors.length; index += 1) {
    const here = leadSectionBodyOf({ text: versions[index] ?? '', heading });
    const before = leadSectionBodyOf({ text: versions[index + 1] ?? '', heading });
    if (here !== before) {
      return authors[index] ?? null;
    }
  }
  return null;
};

export const lockedHeadingsOf = ({ current, history }: Params): ReadonlyArray<string> => {
  const versions = [current, ...history.map((entry) => entry.value)];
  const authors = history.map((entry) => entry.author);
  return Object.values(LEAD_SUMMARY_HEADINGS).filter(
    (heading) => ownerOf({ versions, authors, heading }) === 'user',
  );
};
