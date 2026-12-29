import { maskKnownSecrets } from '../../../shared/utils/maskKnownSecrets';
import { cutText } from './cutText';
import { maskMailCodes } from './maskMailCodes';
import { maskMailUrls } from './maskMailUrls';

type Params = { readonly text: string };

const MAX_MASKED = 20_000;

export const maskMailSecrets = ({ text }: Params): string => {
  const plain = maskKnownSecrets({ text: cutText({ text, max: MAX_MASKED }) });
  return maskMailCodes({ text: maskMailUrls({ text: plain }) });
};
