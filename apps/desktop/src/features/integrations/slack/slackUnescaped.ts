type Params = {
  readonly text: string;
};

const ESCAPE_PATTERN = /&(amp|lt|gt);/g;

const CHARACTERS: ReadonlyMap<string, string> = new Map([
  ['amp', '&'],
  ['lt', '<'],
  ['gt', '>'],
]);

export const slackUnescaped = ({ text }: Params): string =>
  text.replace(ESCAPE_PATTERN, (whole: string, name: string) => CHARACTERS.get(name) ?? whole);
