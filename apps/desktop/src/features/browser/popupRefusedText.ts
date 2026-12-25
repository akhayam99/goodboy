type Params = {
  readonly reason: string;
};

const WORDS: ReadonlyMap<string, string> = new Map([
  ['not-web-address', "This page asked for a window that can't open here."],
  ['too-many-popups', 'This page opened too many tabs. Close one and try again.'],
]);

const FALLBACK = "The page couldn't open its window. Try again.";

export const popupRefusedText = ({ reason }: Params): string => WORDS.get(reason) ?? FALLBACK;
