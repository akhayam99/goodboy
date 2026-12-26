import { createBaseHtml } from '../html/createBaseHtml.mjs';
import { createWordmark } from '../html/createWordmark.mjs';
import { HEADLINE } from './HEADLINE.mjs';
import { pictureUrl } from './pictureUrl.mjs';
import { SKY_CSS } from './SKY_CSS.mjs';

const COVERS = {
  'X header': { left: 420, fontSize: 68, skyY: 50, hasWordmark: false },
  'LinkedIn company cover': { left: 400, fontSize: 42, skyY: 40, hasWordmark: false },
  'LinkedIn profile background': { left: 600, fontSize: 62, skyY: 42, hasWordmark: true },
};

export const isCover = (surface) => Object.hasOwn(COVERS, surface);

export const createCoverHtml = ({ format, tileColor, mascotBase64 }) => {
  const { left, fontSize, skyY, hasWordmark } = COVERS[format.surface];
  return createBaseHtml({
    width: format.width,
    height: format.height,
    accent: '#fff',
    bodyClass: 'cover',
    content: `
      <div class="sky"></div>
      <div class="words">
        ${hasWordmark ? createWordmark({ size: 48, tileColor, mascotBase64 }) : ''}
        <h1>${HEADLINE}</h1>
      </div>`,
    extraCss: `
      ${SKY_CSS}
      .sky { background-image: linear-gradient(rgb(8 14 26 / 0.14), rgb(8 14 26 / 0.14)), url(${pictureUrl('src/pictures/files/dawn-2400.avif')}); background-size: 100% 100%, cover; background-position: 50% ${skyY}% }
      .words { position: absolute; inset: 0 5% 0 ${left}px; display: grid; align-content: center; justify-items: start; gap: 22px }
      h1 { font-size: ${fontSize}px; line-height: 1.08 }
    `,
  });
};
