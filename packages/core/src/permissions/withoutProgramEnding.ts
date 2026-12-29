type Params = {
  readonly name: string;
};

type EndParams = {
  readonly text: string;
  readonly end: number;
};

const PROGRAM_ENDINGS: ReadonlyArray<string> = ['.exe', '.cmd', '.bat', '.com', '.'];

const endingAt = ({ text, end }: EndParams): string | null =>
  PROGRAM_ENDINGS.find((ending) => end > ending.length && text.endsWith(ending, end)) ?? null;

export const withoutProgramEnding = ({ name }: Params): string => {
  const text = name.toLowerCase();
  let end = text.length;
  for (let ending = endingAt({ text, end }); ending !== null; ending = endingAt({ text, end })) {
    end -= ending.length;
  }
  return name.slice(0, name.length - (text.length - end));
};
