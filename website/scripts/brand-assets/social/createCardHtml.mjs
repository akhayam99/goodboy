import { createBaseHtml } from '../html/createBaseHtml.mjs';
import { createWordmark } from '../html/createWordmark.mjs';
import { HEADLINES } from './HEADLINES.mjs';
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
      <div class="stage">
        <div class="window"><img src="${pictureUrl('scripts/brand-assets/source/window.avif')}" alt=""></div>
      </div>
      <div class="words">
        ${createWordmark({ size: 52 * unit, tileColor, mascotBase64 })}
        <h1>${HEADLINES.card}</h1>
        <p>${HEADLINES.cardNote}</p>
      </div>`,
    extraCss: `
      ${SKY_CSS}
      .sky { background-image: linear-gradient(90deg, rgb(6 12 24 / 0.5), rgb(6 12 24 / 0.34) 38%, transparent 62%), url(${pictureUrl('scripts/brand-assets/source/sky-card.avif')}); background-size: 100% 100%, 100%; background-position: 50% 100% }
      .stage { position: absolute; left: ${px(554)}; top: ${px(62)}; perspective: ${px(2200)}; perspective-origin: 0 40% }
      .window { position: relative; overflow: hidden; width: ${px(688)}; border-radius: ${px(16)}; background: rgb(16 24 40 / 0.36); backdrop-filter: blur(${px(30)}) saturate(1.7); box-shadow: inset 0 0 0 ${px(1)} rgb(255 255 255 / 0.32), inset ${px(1.5)} ${px(1)} 0 rgb(255 226 196 / 0.8), 0 ${px(80)} ${px(120)} ${px(-30)} rgb(2 7 15 / 0.85), 0 ${px(10)} ${px(30)} ${px(-8)} rgb(2 7 15 / 0.5); transform: rotateY(-18deg) rotateX(5deg) rotateZ(1deg); transform-origin: 0 50% }
      .window::after { content: ""; position: absolute; inset: 0; background: linear-gradient(115deg, rgb(255 226 196 / 0.16), transparent 26%) }
      .window img { display: block; width: 100% }
      .words { position: absolute; left: ${px(60)}; top: ${px(54)} }
      h1 { margin-top: ${px(58)}; font-size: ${px(70)}; line-height: 1 }
      p { margin-top: ${px(26)}; font-size: ${px(25)}; font-weight: 500; line-height: 1.4; letter-spacing: -0.014em; color: rgb(255 255 255 / 0.95) }
    `,
  });
};
