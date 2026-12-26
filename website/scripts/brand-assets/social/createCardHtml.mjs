import { createBaseHtml } from '../html/createBaseHtml.mjs';
import { createWordmark } from '../html/createWordmark.mjs';
import { HEADLINE } from './HEADLINE.mjs';
import { pictureUrl } from './pictureUrl.mjs';
import { SKY_CSS } from './SKY_CSS.mjs';

const DRAWN_WIDTH = 1200;

export const createCardHtml = ({ format, tileColor, mascotBase64 }) => {
  const unit = format.width / DRAWN_WIDTH;
  const px = (value) => `${value * unit}px`;
  return createBaseHtml({
    width: format.width,
    height: format.height,
    accent: '#fff',
    bodyClass: 'card',
    content: `
      <div class="sky"></div>
      <div class="words">
        ${createWordmark({ size: 52 * unit, tileColor, mascotBase64 })}
        <h1>${HEADLINE}</h1>
      </div>
      <div class="window"><img src="${pictureUrl('scripts/brand-assets/source/window.avif')}" alt=""></div>`,
    extraCss: `
      ${SKY_CSS}
      .sky { background-image: linear-gradient(180deg, rgb(8 14 26 / 0.5), rgb(8 14 26 / 0.1) 62%), url(${pictureUrl('src/pictures/files/hero-dawn-2400.avif')}); background-size: 118%; background-position: 50% 12% }
      .words { position: absolute; inset: 0; display: grid; justify-items: center; align-content: start; gap: ${px(26)}; padding-top: ${px(44)}; text-align: center }
      h1 { max-width: ${px(1000)}; font-size: ${px(76)}; line-height: ${px(78)} }
      .window { position: absolute; left: ${px(100)}; top: ${px(338)}; width: ${px(1000)}; overflow: hidden; border-radius: ${px(16)}; background: rgb(9 14 20 / 0.2); backdrop-filter: blur(${px(26)}) saturate(1.9); box-shadow: 0 0 0 ${px(1)} rgb(255 255 255 / 0.3), 0 ${px(40)} ${px(90)} ${px(-20)} rgb(4 10 20 / 0.7) }
      .window img { display: block; width: 100% }
    `,
  });
};
