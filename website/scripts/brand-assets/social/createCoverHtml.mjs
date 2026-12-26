import { createBaseHtml } from '../html/createBaseHtml.mjs';
import { createWordmark } from '../html/createWordmark.mjs';
import { HEADLINES } from './HEADLINES.mjs';
import { pictureUrl } from './pictureUrl.mjs';
import { SKY_CSS } from './SKY_CSS.mjs';

const COVERS = {
  'X header': { left: 420, fontSize: 60, skyY: 0, hasWordmark: false },
  'LinkedIn company cover': { left: 380, fontSize: 40, skyY: 17, hasWordmark: false },
  'LinkedIn profile background': { left: 600, fontSize: 54, skyY: 8, hasWordmark: true },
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
        <h1>${HEADLINES.cover}</h1>
      </div>`,
    extraCss: `
      ${SKY_CSS}
      .sky { background: url(${pictureUrl('scripts/brand-assets/source/sky-cover.avif')}) 60% ${skyY}% / 138% }
      .words { position: absolute; inset: 0 5% 0 ${left}px; display: grid; align-content: center; justify-items: start; gap: 22px }
      h1 { font-size: ${fontSize}px; line-height: 1.08; white-space: nowrap }
    `,
  });
};
