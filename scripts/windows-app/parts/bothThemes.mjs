import { check } from '../check.mjs';

const THEMES = [
  { name: 'light', press: /^Switch to light theme$/, after: /^Switch to dark theme$/ },
  { name: 'dark', press: /^Switch to dark theme$/, after: /^Switch to light theme$/ },
];
const GROUND = 'getComputedStyle(document.body).backgroundColor';

export const bothThemes = async ({ stage }) => {
  const { app, pictures } = stage;
  const { hands, page } = app;
  const grounds = [];
  for (const { name, press, after } of THEMES) {
    await hands.press({ name: press });
    await hands.find({ role: 'button', name: after });
    await pictures.ofBoth({ page, name: `15-${name}` });
    grounds.push(await page.read({ expression: GROUND }));
  }
  check({ isTrue: grounds[0] !== grounds[1], problem: `one ground for both: ${grounds[0]}` });
  return `the session page is drawn on ${grounds.join(' and on ')}`;
};
