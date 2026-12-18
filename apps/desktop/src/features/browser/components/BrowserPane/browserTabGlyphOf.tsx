import type { ComponentType } from 'react';
import { BrowserFavicon } from './BrowserFavicon';

type Params = {
  readonly url: string;
  readonly isAsleep: boolean;
};

export const browserTabGlyphOf = ({ url, isAsleep }: Params): ComponentType => {
  const Glyph = () => <BrowserFavicon url={url} isAsleep={isAsleep} />;
  return Glyph;
};
