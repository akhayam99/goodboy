import { contentDigest } from './contentDigest';
import { patchSectionsOf } from './patchSectionsOf';

const INDEX_LINE = /^index [^\n]*\n/m;
const BINARY_LINE = /^(?:Binary files |GIT binary patch)/m;
const FIRST_HUNK = /^@@ /m;

type Params = {
  readonly patch: string | null;
};

type PathParams = {
  readonly path: string;
};

type SectionParams = {
  readonly section: string;
};

export type FileContentOf = (params: PathParams) => string | null;

const readingTextOf = ({ section }: SectionParams): string => {
  const hunkAt = section.search(FIRST_HUNK);
  const head = hunkAt === -1 ? section : section.slice(0, hunkAt);
  if (BINARY_LINE.test(head)) {
    return section;
  }
  return `${head.replace(INDEX_LINE, '')}${section.slice(head.length)}`;
};

export const fileContentsOf = ({ patch }: Params): FileContentOf => {
  if (patch === null) {
    return () => null;
  }
  let sections: ReadonlyMap<string, string> | null = null;
  const digests = new Map<string, string>();
  return ({ path }) => {
    const known = digests.get(path);
    if (known !== undefined) {
      return known;
    }
    sections ??= patchSectionsOf({ patch });
    const section = sections.get(path);
    if (section === undefined) {
      return null;
    }
    const digest = contentDigest({ text: readingTextOf({ section }) });
    digests.set(path, digest);
    return digest;
  };
};
