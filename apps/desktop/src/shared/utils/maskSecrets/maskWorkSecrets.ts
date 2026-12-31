import { maskMailUrls } from './maskMailUrls';
import { maskPasswords } from './maskPasswords';
import { maskReadKeys } from './maskReadKeys';

type Params = { readonly text: string };

export const maskWorkSecrets = ({ text }: Params): string =>
  maskPasswords({
    text: maskMailUrls({ text: maskReadKeys({ text }), isAboutCode: true }),
    isAboutCode: true,
  });
