import { findSecretMatches } from '@goodboy/core/secret-scan';

type Params = { readonly text: string };

const KEY_BLOCK =
  /-----BEGIN [A-Z0-9 ]{0,40}PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z0-9 ]{0,40}PRIVATE KEY-----|$)/g;

export const maskKnownSecrets = ({ text }: Params): string => {
  const keyless = text.replace(KEY_BLOCK, '[secret]');
  const found = [...new Set(findSecretMatches({ text: keyless }).map((match) => match.value))];
  return found.reduce((masked, value) => masked.split(value).join('[secret]'), keyless);
};
