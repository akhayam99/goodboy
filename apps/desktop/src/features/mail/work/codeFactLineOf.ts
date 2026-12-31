import { cutText } from '../../../shared/utils/maskSecrets/cutText';
import { maskWorkSecrets } from '../../../shared/utils/maskSecrets/maskWorkSecrets';

type Params = {
  readonly text: string;
  readonly max: number;
};

export const codeFactLineOf = ({ text, max }: Params): string =>
  cutText({ text: maskWorkSecrets({ text }).replace(/\s+/g, ' ').trim(), max });
