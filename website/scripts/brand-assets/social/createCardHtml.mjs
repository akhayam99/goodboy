import { createBaseHtml } from '../html/createBaseHtml.mjs';
import { createWordmark } from '../html/createWordmark.mjs';
import { readLogoPaths } from '../readers/readLogoPaths.mjs';
import { LAYOUTS } from './LAYOUTS.mjs';
import { pictureUrl } from './pictureUrl.mjs';

const SOURCE = 'scripts/brand-assets/source';
const WINDOW_RADIUS_RATIO = 0.0135;
const NOTE_RATIO = 0.37;
const WORDMARK_RATIO = 0.76;

const drawLogos = ({ paths }) =>
  paths
    .map((path) => `<svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="${path}"/></svg>`)
    .join('');

export const createCardHtml = ({ format, tileColor, mascotBase64 }) => {
  const { sky, hasWordmark, headline, note, words, text, logos, window } = LAYOUTS[format.surface];
  const { agents, tools } = readLogoPaths();
  const radius = window.width * WINDOW_RADIUS_RATIO;
  return createBaseHtml({
    width: format.width,
    height: format.height,
    accent: '#fff',
    bodyClass: 'card',
    content: `
      <div class="sky"></div>
      <div class="window"><img src="${pictureUrl({ relativePath: `${SOURCE}/window.avif` })}" alt=""></div>
      <div class="logos">${drawLogos({ paths: agents })}<i></i>${drawLogos({ paths: tools })}</div>
      <div class="words">
        ${hasWordmark ? createWordmark({ size: text * WORDMARK_RATIO, tileColor, mascotBase64 }) : ''}
        <h1>${headline}</h1>
        <p>${note}</p>
      </div>`,
    extraCss: `
      body { position: relative; color: #fff; -webkit-font-smoothing: antialiased }
      .sky { position: absolute; inset: 0; background: linear-gradient(${sky.shade}deg, rgb(6 12 24 / 0.5), rgb(6 12 24 / 0.42) 52%, rgb(6 12 24 / 0.2) 82%), url(${pictureUrl({ relativePath: `${SOURCE}/${sky.file}.avif` })}) 50% ${sky.y}% / cover no-repeat }
      .window { position: absolute; left: ${window.left}px; top: ${window.top}px; width: ${window.width}px; overflow: hidden; border-radius: ${radius}px; background: rgb(14 21 36 / 0.36); backdrop-filter: blur(${radius * 2}px) saturate(1.7); box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.34), inset 0 1px 0 rgb(255 232 208 / 0.6), 0 ${radius * 4}px ${radius * 7}px -${radius * 1.6}px rgb(2 7 15 / 0.8), 0 ${radius * 0.6}px ${radius * 2}px -${radius * 0.4}px rgb(2 7 15 / 0.45) }
      .window img { display: block; width: 100% }
      .logos { position: absolute; left: ${logos.left}px; top: ${logos.top}px; width: ${logos.width}px; display: flex; align-items: center; justify-content: space-between; opacity: 0.94 }
      .logos svg { width: 3.65%; fill: #fff }
      .logos i { width: 0.16%; align-self: stretch; margin-block: 0.35%; background: rgb(255 255 255 / 0.5) }
      .words { position: absolute; left: ${words.left}px; top: ${words.top}px }
      .wordmark { display: flex; align-items: center; margin-bottom: ${text * 0.8}px; font-weight: 600; letter-spacing: -0.025em }
      .tile { display: grid; place-items: center }
      h1 { font-size: ${text}px; font-weight: 560; line-height: 1.01; letter-spacing: -0.045em; white-space: nowrap }
      p { margin-top: ${text * 0.36}px; font-size: ${text * NOTE_RATIO}px; font-weight: 500; line-height: 1.38; letter-spacing: -0.014em; color: rgb(255 255 255 / 0.95); white-space: nowrap }
    `,
  });
};
