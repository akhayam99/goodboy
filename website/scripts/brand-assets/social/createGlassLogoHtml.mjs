import { createBaseHtml } from '../html/createBaseHtml.mjs';
import { createMascot } from '../html/createMascot.mjs';
import { pictureUrl } from './pictureUrl.mjs';

export const createGlassLogoHtml = ({ format, tileColor, mascotBase64 }) =>
  createBaseHtml({
    width: format.width,
    height: format.height,
    accent: '#fff',
    bodyClass: 'glass-logo',
    content: `
      <div class="glass"><div class="cover"></div><div class="light"></div></div>
      ${createMascot({ className: 'mascot', mascotBase64 })}`,
    extraCss: `
      body { position: relative; background: ${tileColor} }
      .glass { position: absolute; inset: 0; -webkit-mask: linear-gradient(#000 16%, rgb(0 0 0 / 0.86) 28%, rgb(0 0 0 / 0.55) 40%, rgb(0 0 0 / 0.22) 50%, rgb(0 0 0 / 0.06) 58%, transparent 66%) }
      .cover { position: absolute; inset: -80px; background: url(${pictureUrl({ relativePath: 'public/brand/linkedin-company-cover.jpg' })}) -67px -194px / 4168px auto no-repeat; filter: blur(34px) saturate(1.55) brightness(0.8) }
      .light { position: absolute; inset: 0; background: linear-gradient(180deg, rgb(255 244 232 / 0.2), rgb(255 244 232 / 0.04) 20%, transparent 34%), radial-gradient(90% 46% at 22% 0, rgb(255 236 218 / 0.16), transparent) }
      .mascot { position: absolute; inset: 0; width: 70%; height: 70%; margin: auto }
    `,
  });
