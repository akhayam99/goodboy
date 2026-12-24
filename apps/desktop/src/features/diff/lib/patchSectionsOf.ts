import { diffHeaderPaths } from '@goodboy/core/github';

const HEADER = 'diff --git ';
const SECTION_START = /^(?=diff --git )/m;

type Params = {
  readonly patch: string;
};

type SectionParams = {
  readonly section: string;
};

const pathOfSection = ({ section }: SectionParams): string => {
  const lineEnd = section.indexOf('\n');
  const line = lineEnd === -1 ? section : section.slice(0, lineEnd);
  return diffHeaderPaths({ line })?.newPath ?? line.slice(HEADER.length);
};

export const patchSectionsOf = ({ patch }: Params): ReadonlyMap<string, string> =>
  new Map(
    String(patch)
      .split(SECTION_START)
      .filter((section) => section.startsWith(HEADER))
      .map((section) => [pathOfSection({ section }), section] as const),
  );
