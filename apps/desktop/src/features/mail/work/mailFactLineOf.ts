import { cutText } from './cutText';
import { maskMailSecrets } from './maskMailSecrets';

type Params = {
  readonly text: string;
  readonly max: number;
};

export const mailFactLineOf = ({ text, max }: Params): string =>
  cutText({ text: maskMailSecrets({ text }).replace(/\s+/g, ' ').trim(), max });
