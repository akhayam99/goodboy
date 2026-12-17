import { maskCode } from './maskCode';

type TextParams = {
  readonly text: string;
};

type Params = TextParams & {
  readonly apply: (params: TextParams) => string;
};

export const withCodeMasked = ({ text, apply }: Params): string => {
  const masked = maskCode({ text });
  return masked.restore({ text: apply({ text: masked.text }) });
};
