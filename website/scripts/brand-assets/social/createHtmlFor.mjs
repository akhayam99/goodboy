import { createAvatarHtml } from './createAvatarHtml.mjs';
import { createCardHtml } from './createCardHtml.mjs';
import { createCoverHtml, isCover } from './createCoverHtml.mjs';

const CARDS = ['og-image', 'GitHub social preview'];

export const createHtmlFor = ({ format, tileColor, mascotBase64 }) => {
  if (CARDS.includes(format.surface)) {
    return createCardHtml({ format, tileColor, mascotBase64 });
  }
  if (format.surface === 'X avatar') {
    return createAvatarHtml({ format, tileColor, mascotBase64 });
  }
  if (isCover(format.surface)) {
    return createCoverHtml({ format, tileColor, mascotBase64 });
  }
  throw new Error(`No brand asset layout exists for ${format.surface}`);
};
