import { isAddressWrittenIn } from './isAddressWrittenIn';

type Params = {
  readonly address: string;
  readonly userText: string | null;
};

export type BrowserStart = Readonly<{ url: string; site: string }>;

export const browserStartOf = ({ address, userText }: Params): BrowserStart => {
  const { href, origin } = new URL(address);
  const isWritten = userText !== null && isAddressWrittenIn({ address, text: userText });
  return { url: isWritten ? href : `${origin}/`, site: origin };
};
