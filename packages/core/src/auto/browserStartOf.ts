import { isModelNamedIn } from './userAskOf';

type Params = {
  readonly address: string;
  readonly userText: string | null;
};

export type BrowserStart = Readonly<{ url: string; site: string }>;

export const browserStartOf = ({ address, userText }: Params): BrowserStart => {
  const { host, href, origin, protocol } = new URL(address);
  const written = href.slice(`${protocol}//`.length);
  const isWritten =
    written !== `${host}/` &&
    userText !== null &&
    isModelNamedIn({ text: userText, model: written });
  return { url: isWritten ? href : `${origin}/`, site: origin };
};
