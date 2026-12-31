import { hasForeignLink } from '../../mail/work/hasForeignLink';

type Params = {
  readonly text: string;
};

const WORD = /\S+/g;
const ADDRESSED = /@|:\/\/|www\./i;
const STOP = /(?<=[\p{L}\p{N}])\.(?=\p{L}{2})/gu;

export const withSpacedStops = ({ text }: Params): string =>
  text.replace(WORD, (word) =>
    ADDRESSED.test(word) || !hasForeignLink({ text: word, allowed: '' })
      ? word
      : word.replace(STOP, '. '),
  );
