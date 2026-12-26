import { createAvatarHtml } from './createAvatarHtml.mjs';
import { createCardHtml } from './createCardHtml.mjs';
import { createGlassLogoHtml } from './createGlassLogoHtml.mjs';
import { GLASS_LOGOS } from './GLASS_LOGOS.mjs';
import { LAYOUTS } from './LAYOUTS.mjs';

export const createHtmlFor = ({ format, tileColor, mascotBase64 }) => {
  if (format.surface === 'Avatar') {
    return createAvatarHtml({ format, tileColor, mascotBase64 });
  }
  if (Object.hasOwn(GLASS_LOGOS, format.surface)) {
    return createGlassLogoHtml({ format, tileColor });
  }
  if (Object.hasOwn(LAYOUTS, format.surface)) {
    return createCardHtml({ format, tileColor, mascotBase64 });
  }
  throw new Error(`No brand asset layout exists for ${format.surface}`);
};
