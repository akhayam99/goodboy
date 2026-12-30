import { withoutProgramEnding } from './withoutProgramEnding';

type Params = {
  readonly word: string;
};

export const programNamesOf = ({ word }: Params): ReadonlyArray<string> => {
  const bare = word.replaceAll('"', '').replaceAll("'", '').toLowerCase();
  const joined = bare.replaceAll('\\', '');
  const names = [
    joined.slice(joined.lastIndexOf('/') + 1),
    bare.slice(Math.max(bare.lastIndexOf('/'), bare.lastIndexOf('\\')) + 1),
  ];
  return names.map((name) => withoutProgramEnding({ name }));
};
