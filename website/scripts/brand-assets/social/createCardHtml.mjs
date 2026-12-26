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
      <div class="glass"><div class="agents"><img src="${pictureUrl('scripts/brand-assets/source/agents.avif')}" alt=""></div></div>`,
    extraCss: `
      ${SKY_CSS}
      .sky { background-image: linear-gradient(180deg, rgb(8 14 26 / 0.44), rgb(8 14 26 / 0.3) 48%, transparent 74%), url(${pictureUrl('scripts/brand-assets/source/sky-card.avif')}); background-size: cover, 109%; background-position: 50% 100% }
      .words { position: absolute; inset: 0; display: grid; justify-items: center; align-content: start; gap: ${px(18)}; padding-top: ${px(38)}; text-align: center }
      h1 { max-width: ${px(940)}; font-size: ${px(97)}; line-height: ${px(94)} }
      .glass { position: absolute; left: ${px(92)}; top: ${px(328)}; width: ${px(1016)}; padding: ${px(10)}; border-radius: ${px(30)}; background: rgb(255 255 255 / 0.14); backdrop-filter: blur(${px(20)}) saturate(1.8); box-shadow: inset 0 0 0 ${px(1)} rgb(255 255 255 / 0.36), 0 ${px(40)} ${px(80)} ${px(-24)} rgb(4 10 20 / 0.7) }
      .agents { overflow: hidden; border-radius: ${px(20)}; background: #111215 }
      .agents img { display: block; width: 100%; margin-top: ${px(-9)} }
    `,
  });
};
