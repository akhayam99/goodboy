import { appendAttribution } from '../../shared/utils/attribution';

type Params = {
  readonly text: string;
  readonly permalink: string;
  readonly isSigned: boolean;
};

type SignedParams = {
  readonly text: string;
};

const signedOf = ({ text }: SignedParams): string =>
  appendAttribution({ body: text, isEnabled: true, syntax: 'markdown' });

export const taskEndingOf = ({ text, permalink, isSigned }: Params): ReadonlyArray<string> => {
  const typed = text.trimEnd();
  const isAlreadySigned = typed !== '' && signedOf({ text: typed }) === typed;
  return [
    ...(typed.includes(permalink) ? [] : [permalink]),
    ...(isSigned && !isAlreadySigned ? [signedOf({ text: '' }).trim()] : []),
  ];
};
