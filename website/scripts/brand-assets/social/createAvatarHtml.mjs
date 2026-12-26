import { createBaseHtml } from '../html/createBaseHtml.mjs';
import { createMascot } from '../html/createMascot.mjs';

export const createAvatarHtml = ({ format, tileColor, mascotBase64 }) =>
  createBaseHtml({
    width: format.width,
    height: format.height,
    accent: '#fff',
    bodyClass: 'avatar',
    content: createMascot({ className: 'mascot', mascotBase64 }),
    extraCss: `
    body { display: grid; place-items: center; background: ${tileColor} }
    .mascot { width: 70vh; height: 70vh }
  `,
  });
