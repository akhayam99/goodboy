import { isAddressWrittenIn } from './isAddressWrittenIn';

type Params = {
  readonly address: string;
  readonly userText: string | null;
  readonly ownPages?: ReadonlyArray<string>;
};

export type BrowserStart = Readonly<{ url: string; site: string }>;

export const browserStartOf = ({ address, userText, ownPages = [] }: Params): BrowserStart => {
  const { href, origin } = new URL(address);
  const isWritten = userText !== null && isAddressWrittenIn({ address, text: userText });
  const isKnown = isWritten || ownPages.includes(href);
  return { url: isKnown ? href : `${origin}/`, site: origin };
};
