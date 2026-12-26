import type { RequestToRead } from './requestToReadOf';

type Params = {
  readonly text: string | null;
};

export const textToReadOf = ({ text }: Params): RequestToRead => ({
  text,
  edit: null,
  runNote: null,
  isOutsideSandbox: false,
});
