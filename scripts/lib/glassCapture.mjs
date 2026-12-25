import { writeFileSync } from 'node:fs';
import { openBrowser, pause } from './glassBrowser.mjs';
import { healReads } from './glassHeal.mjs';
import { frozenClockSource } from './frozenClock.mjs';

const BEFORE_LOAD = `
localStorage.setItem('goodboy:material:v1', 'glass');
localStorage.setItem('goodboy:theme', 'dark');
`;

const AFTER_LOAD = `
(() => {
  const root = document.documentElement;
  root.style.setProperty('--titlebar-inset', '72px');
  root.setAttribute('data-vibrancy', '');
  const style = document.createElement('style');
  style.textContent = "html, html[data-material='glass'], body, #root { background: transparent !important; } html[data-material='glass'] { --material-canvas: color-mix(in oklab, var(--color-chrome) 38%, transparent) !important; --material-sheet-fill: color-mix(in oklab, var(--color-background) 84%, transparent) !important; }";
  document.head.appendChild(style);
  for (const wrapper of document.querySelectorAll('#root .bg-background')) {
    const box = wrapper.getBoundingClientRect();
    if (box.width >= window.innerWidth && box.height >= window.innerHeight) {
      wrapper.style.setProperty('background', 'transparent', 'important');
    }
  }
  return root.getAttribute('data-material');
})()
`;

export const capturePass = async ({ base, scene, width, height, scale, settleMs, after = [], region, output, frozenAt = null }) => {
  const { send, close } = await openBrowser({ width, height });
  try {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: scale,
      mobile: false,
    });
    await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
    await send('Page.enable');
    await send('Page.addScriptToEvaluateOnNewDocument', { source: BEFORE_LOAD });
    if (frozenAt !== null) {
      await send('Page.addScriptToEvaluateOnNewDocument', { source: frozenClockSource({ at: frozenAt }) });
    }
    await send('Page.navigate', { url: `${base}/?scene=${scene}&theme=dark&brand=1` });
    await pause(settleMs);
    const applied = await send('Runtime.evaluate', { expression: AFTER_LOAD, returnByValue: true });
    if (applied.result?.result?.value !== 'glass') {
      throw new Error(`${scene} did not render in glass ${JSON.stringify(applied)}`);
    }
    const isHealed = await healReads({ send }).catch((error) => {
      throw new Error(`${scene} ${error.message}`);
    });
    if (isHealed !== true) {
      throw new Error(`${scene} still shows a failed read after healing`);
    }
    for (const step of after) {
      const stepped = await send('Runtime.evaluate', {
        expression: step,
        awaitPromise: true,
        returnByValue: true,
      });
      if (stepped.result?.exceptionDetails !== undefined) {
        throw new Error(`${scene} step failed ${JSON.stringify(stepped.result.exceptionDetails.exception ?? {})}`);
      }
    }
    await pause(1500);
    let rect = null;
    if (region !== undefined) {
      const measured = await send('Runtime.evaluate', { expression: region, awaitPromise: true, returnByValue: true });
      rect = measured.result?.result?.value ?? null;
      if (rect === null) {
        throw new Error(`${scene} region not found ${JSON.stringify(measured.result ?? {})}`);
      }
    }
    const shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
    if (shot.result?.data === undefined) {
      throw new Error(`capture failed ${JSON.stringify(shot.error ?? {})}`);
    }
    writeFileSync(output, Buffer.from(shot.result.data, 'base64'));
    return rect;
  } finally {
    close();
  }
};

export const renderPage = async ({ url, width, height, scale, settleMs, output }) => {
  const { send, close } = await openBrowser({ width, height });
  try {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: scale,
      mobile: false,
    });
    await send('Page.enable');
    await send('Page.navigate', { url });
    await pause(settleMs);
    const shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
    if (shot.result?.data === undefined) {
      throw new Error(`render failed ${JSON.stringify(shot.error ?? {})}`);
    }
    writeFileSync(output, Buffer.from(shot.result.data, 'base64'));
  } finally {
    close();
  }
};
