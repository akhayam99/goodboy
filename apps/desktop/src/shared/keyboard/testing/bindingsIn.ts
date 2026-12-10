const BINDING = /\b(?:useShortcut|registerShortcut)\(\s*['"]([\w.]+)['"]/g;

type Params = {
  readonly text: string;
};

export const bindingsIn = ({ text }: Params): ReadonlyArray<string> =>
  [...text.matchAll(BINDING)].map((match) => match[1] ?? '');
