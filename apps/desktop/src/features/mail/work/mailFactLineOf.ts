import { cutText } from '../../../shared/utils/maskSecrets/cutText';
import { maskMailSecrets } from '../../../shared/utils/maskSecrets/maskMailSecrets';

type Params = {
  readonly text: string;
  readonly max: number;
};

export const mailFactLineOf = ({ text, max }: Params): string =>
  cutText({ text: maskMailSecrets({ text }).replace(/\s+/g, ' ').trim(), max });
