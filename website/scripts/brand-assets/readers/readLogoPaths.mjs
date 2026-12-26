import { readSource } from './readSource.mjs';

const LOGO_ROW = 'docs/readme/readme-logos-dark.svg';
const AGENT_COUNT = 8;
const LOGO_COUNT = 15;

export const readLogoPaths = () => {
  const paths = [...readSource(LOGO_ROW).matchAll(/scale\([\d.]+\)"><path d="([^"]+)"/g)].map(
    (match) => match[1],
  );
  if (paths.length !== LOGO_COUNT) {
    throw new Error(`Expected ${LOGO_COUNT} logos in ${LOGO_ROW}, found ${paths.length}`);
  }
  return { agents: paths.slice(0, AGENT_COUNT), tools: paths.slice(AGENT_COUNT) };
};
