import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { CHROME } from '../chrome.mjs';
import { WEBSITE_DIRECTORY } from '../paths.mjs';
import { FAVICON_ICO_SIZES, FAVICON_PNG_FILES } from '../tileMetrics.mjs';
import { createFaviconPngHtml } from './createFaviconPngHtml.mjs';
import { createIco } from './createIco.mjs';

const renderPng = ({ svgSource, size }) => {
  const htmlPath = resolve(tmpdir(), `goodboy-favicon-${size}-${process.pid}.html`);
  const pngPath = resolve(tmpdir(), `goodboy-favicon-${size}-${process.pid}.png`);
  try {
    writeFileSync(htmlPath, createFaviconPngHtml({ svgSource, size }));
    execFileSync(CHROME, [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--default-background-color=00000000',
      '--force-device-scale-factor=1',
      `--window-size=${size},${size}`,
      `--screenshot=${pngPath}`,
      pathToFileURL(htmlPath).href,
    ]);
    return readFileSync(pngPath);
  } finally {
    [htmlPath, pngPath].filter((path) => existsSync(path)).forEach((path) => unlinkSync(path));
  }
};

const writeIfChanged = ({ fileName, bytes }) => {
  const outputPath = resolve(WEBSITE_DIRECTORY, 'public', fileName);
  if (existsSync(outputPath) && readFileSync(outputPath).equals(bytes)) {
    console.log(`${fileName} already matches favicon.svg, no change needed`);
    return;
  }
  writeFileSync(outputPath, bytes);
  console.log('rendered', outputPath);
};

export const renderFaviconPngs = ({ svgSource }) => {
  FAVICON_PNG_FILES.forEach(({ fileName, size }) => {
    writeIfChanged({ fileName, bytes: renderPng({ svgSource, size }) });
  });
  const images = FAVICON_ICO_SIZES.map((size) => ({ size, png: renderPng({ svgSource, size }) }));
  writeIfChanged({ fileName: 'favicon.ico', bytes: createIco({ images }) });
};
