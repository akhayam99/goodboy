import { findSecretMatches } from '@goodboy/core/secret-scan';
import { cutText } from './cutText';
import { maskMailCodes } from './maskMailCodes';
import { maskMailUrls } from './maskMailUrls';

type Params = { readonly text: string };

const MAX_MASKED = 20_000;
const KEY_BLOCK =
  /-----BEGIN [A-Z0-9 ]{0,40}PRIVATE KEY-----[\s\S]{0,8000}?(?:-----END [A-Z0-9 ]{0,40}PRIVATE KEY-----|$)/g;

export const maskMailSecrets = ({ text }: Params): string => {
  const keyless = cutText({ text, max: MAX_MASKED }).replace(KEY_BLOCK, '[secret]');
  const found = [...new Set(findSecretMatches({ text: keyless }).map((match) => match.value))];
  const plain = found.reduce((masked, value) => masked.split(value).join('[secret]'), keyless);
  return maskMailCodes({ text: maskMailUrls({ text: plain }) });
};
