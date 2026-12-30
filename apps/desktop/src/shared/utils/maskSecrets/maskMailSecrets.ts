import { maskMailCodes } from './maskMailCodes';
import { maskMailUrls } from './maskMailUrls';
import { maskReadKeys } from './maskReadKeys';

type Params = { readonly text: string };

export const maskMailSecrets = ({ text }: Params): string =>
  maskMailCodes({ text: maskMailUrls({ text: maskReadKeys({ text }) }) });
