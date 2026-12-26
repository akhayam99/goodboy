type Params = {
  readonly text: string;
  readonly limit: number;
};

const QUOTES = 2;

type CharacterParams = {
  readonly character: string;
};

const writtenLengthOf = ({ character }: CharacterParams): number =>
  JSON.stringify(character).length - QUOTES;

export const endThatFitsOf = ({ text, limit }: Params): string => {
  const characters = [...text];
  let room = limit - QUOTES;
  let start = characters.length;
  while (start > 0) {
    room -= writtenLengthOf({ character: characters[start - 1] ?? '' });
    if (room < 0) {
      break;
    }
    start -= 1;
  }
  return characters.slice(start).join('');
};
