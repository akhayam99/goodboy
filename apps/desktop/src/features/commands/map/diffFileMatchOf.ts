type Params = {
  readonly paths: ReadonlyArray<string>;
  readonly spoken: string;
};

type TextParams = {
  readonly text: string;
};

type PathParams = {
  readonly path: string;
};

const SPOKEN_DOT = /\s+(?:punto|dot)\s+/g;

const foldOf = ({ text }: TextParams): string =>
  text
    .toLowerCase()
    .replace(SPOKEN_DOT, '.')
    .replace(/\s+/g, '')
    .replace(/^\.[/]/, '');

const fileBaseOf = ({ path }: PathParams): string => path.split('/').at(-1) ?? path;

const stemOf = ({ path }: PathParams): string => {
  const name = fileBaseOf({ path });
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
};

export const diffFileMatchOf = ({ paths, spoken }: Params): ReadonlyArray<string> => {
  const wanted = foldOf({ text: spoken });
  if (wanted === '') {
    return [];
  }
  const tiers: ReadonlyArray<(path: string) => boolean> = [
    (path) => path.toLowerCase() === wanted,
    (path) => fileBaseOf({ path }).toLowerCase() === wanted,
    (path) => path.toLowerCase().endsWith(`/${wanted}`),
    (path) => stemOf({ path }).toLowerCase() === wanted,
    (path) => fileBaseOf({ path }).toLowerCase().includes(wanted),
  ];
  for (const accepts of tiers) {
    const found = paths.filter(accepts);
    if (found.length > 0) {
      return found;
    }
  }
  return [];
};
