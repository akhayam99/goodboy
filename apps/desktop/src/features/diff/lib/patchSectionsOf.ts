const HEADER = 'diff --git ';
const NEW_SIDE = ' b/';
const SECTION_START = /^(?=diff --git )/m;

type Params = {
  readonly patch: string;
};

type SectionParams = {
  readonly section: string;
};

const pathOfSection = ({ section }: SectionParams): string => {
  const lineEnd = section.indexOf('\n');
  const header = section.slice(HEADER.length, lineEnd === -1 ? section.length : lineEnd);
  const at = header.lastIndexOf(NEW_SIDE);
  return at === -1 ? header : header.slice(at + NEW_SIDE.length);
};

export const patchSectionsOf = ({ patch }: Params): ReadonlyMap<string, string> =>
  new Map(
    String(patch)
      .split(SECTION_START)
      .filter((section) => section.startsWith(HEADER))
      .map((section) => [pathOfSection({ section }), section] as const),
  );
