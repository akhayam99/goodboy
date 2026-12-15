const SIDE_SHARE = 0.07;
const TOP_SHARE = 0.05;
const RADIUS = 12;
const PANEL_RADIUS = 14;

const evenOf = ({ value }) => Math.round(value / 2) * 2;

export const canvasOf = ({ window }) => ({
  width: evenOf({ value: window.width / (1 - 2 * SIDE_SHARE) }),
  height: evenOf({ value: window.height / (1 - 2 * TOP_SHARE) }),
});

const LIGHTS = [
  ['#ff5f57', 14],
  ['#febc2e', 34],
  ['#28c840', 54],
];

export const composeHtml = ({ canvas, window, wall, shot, tint, crop, brightness = 1.4 }) => {
  const radius = crop === undefined ? RADIUS : PANEL_RADIUS;
  const full = crop === undefined ? window : crop.full;
  const shotLeft = crop === undefined ? 0 : -crop.x;
  const shotTop = crop === undefined ? 0 : -crop.y;
  const left = Math.round((canvas.width - window.width) / 2);
  const top = Math.round((canvas.height - window.height) / 2);
  const lights = (crop === undefined ? LIGHTS : []).map(
    ([color, offset]) =>
      `<div class="light" style="left:${offset}px;background:${color}"></div>`,
  ).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
html, body { margin: 0; width: ${canvas.width}px; height: ${canvas.height}px; overflow: hidden; background: #000; }
#desk { position: relative; width: ${canvas.width}px; height: ${canvas.height}px; background: url(${wall}) center / cover; }
#win { position: absolute; left: ${left}px; top: ${top}px; width: ${window.width}px; height: ${window.height}px; border-radius: ${radius}px;
  box-shadow: 0 40px 120px rgba(0, 0, 0, 0.55), 0 12px 32px rgba(0, 0, 0, 0.35), 0 0 0 0.5px rgba(0, 0, 0, 0.5); }
#clip { position: absolute; inset: 0; border-radius: ${radius}px; overflow: hidden; }
#blur { position: absolute; inset: -120px; background: url(${wall}); background-size: ${canvas.width}px ${canvas.height}px;
  background-position: calc(${-left}px + 120px) calc(${-top}px + 120px); filter: blur(50px) saturate(1.9) brightness(${brightness}); }
#tint { position: absolute; inset: 0; background: ${tint}; }
#shot { position: absolute; left: ${shotLeft}px; top: ${shotTop}px; width: ${full.width}px; height: ${full.height}px; display: block; }
#rim { position: absolute; inset: 0; border-radius: ${radius}px; box-shadow: inset 0 0 0 0.5px rgba(255, 255, 255, 0.16); pointer-events: none; }
.light { position: absolute; top: 14px; width: 12px; height: 12px; border-radius: 50%; box-shadow: inset 0 0 0 0.5px rgba(0, 0, 0, 0.18); }
</style></head><body><div id="desk"><div id="win"><div id="clip"><div id="blur"></div><div id="tint"></div><img id="shot" src="${shot}"></div>${lights}<div id="rim"></div></div></div></body></html>`;
};
