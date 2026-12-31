type Params = {
  readonly text: string;
};

const BREAKS = /\n|(?<=[.!?])\s/;

export const sentencesOf = ({ text }: Params): ReadonlyArray<string> =>
  text
    .split(BREAKS)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence !== '');
