import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const STYLESHEET = /<link\b[^>]*\brel="stylesheet"[^>]*\bhref="\/(assets\/[^"]+\.css)"[^>]*>/g;

export const inlineStyles = ({ html, dist }) =>
  html.replace(
    STYLESHEET,
    (_, path) =>
      `<style>${readFileSync(resolve(dist, path), 'utf8').replaceAll('</style', '<\\/style').trim()}</style>`,
  );
