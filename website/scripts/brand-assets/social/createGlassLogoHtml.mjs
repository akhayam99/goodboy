import { createBaseHtml } from '../html/createBaseHtml.mjs';
import { GLASS_LOGOS } from './GLASS_LOGOS.mjs';
import { pictureUrl } from './pictureUrl.mjs';

const CANVAS = 800;

export const createGlassLogoHtml = ({ format, tileColor }) => {
  const { picture, filter, radius, edge, rim, mark, isCutOut } = GLASS_LOGOS[format.surface];
  return createBaseHtml({
    width: format.width,
    height: format.height,
    accent: '#fff',
    bodyClass: 'glass-logo',
    content: `
      <div class="tile">
        <div class="glass"><div class="picture"></div><div class="light"></div></div>
        <div class="edge"></div>
        <div class="rim"></div>
        <i></i>
      </div>`,
    extraCss: `
      body { background: transparent }
      .tile { position: relative; width: ${CANVAS}px; height: ${CANVAS}px; zoom: ${format.width / CANVAS}; overflow: hidden; border-radius: ${isCutOut ? radius : 0}px; background: ${tileColor} }
      .glass { position: absolute; inset: 0; -webkit-mask: linear-gradient(#000 18%, rgb(0 0 0 / 0.88) 30%, rgb(0 0 0 / 0.6) 42%, rgb(0 0 0 / 0.26) 52%, rgb(0 0 0 / 0.07) 60%, transparent 68%) }
      .picture { position: absolute; inset: -100px; background: url(${pictureUrl({ relativePath: `public/brand/${picture.file}` })}) ${picture.left}px ${picture.top}px / ${picture.width}px auto no-repeat; filter: ${filter} }
      .light { position: absolute; inset: 0; background: radial-gradient(75% 40% at 29% 3%, rgb(255 244 232 / 0.32), transparent 70%), radial-gradient(60% 30% at 83% 11%, rgb(196 220 255 / 0.18), transparent 70%) }
      .edge { position: absolute; inset: 0; border-radius: ${radius}px; box-shadow: inset 0 0 0 ${edge}px rgb(20 16 18 / 0.42)${isCutOut ? `, inset 0 0 0 ${edge}px rgb(255 255 255 / 0.13)` : ''}; -webkit-mask: linear-gradient(#000 20%, ${isCutOut ? '#000' : 'transparent'} 56%) }
      .rim { position: absolute; inset: ${edge}px; border-radius: ${radius - edge}px; box-shadow: ${rim}; -webkit-mask: linear-gradient(#000 12%, rgb(0 0 0 / 0.55) 30%, transparent 54%) }
      i { position: absolute; inset: 0; width: ${mark}px; height: ${mark}px; margin: auto; background: #fff; -webkit-mask: url(${pictureUrl({ relativePath: 'scripts/brand-assets/source/mascot-large.png' })}) center / contain no-repeat }
    `,
  });
};
