import { describe, expect, it } from 'vitest';
import { siteAskOf } from './siteAskOf';

const YOUTUBE = 'https://www.youtube.com/';
const FIGMA = 'https://www.figma.com/';
const LINEAR = 'https://linear.app/';

describe('siteAskOf', () => {
  it.each([
    ['apri YouTube', YOUTUBE],
    ['mostrami YouTube nel browser, per favore', YOUTUBE],
    ['mi apri una nuova scheda su you tube?', YOUTUBE],
    ['vai su Figma e fammi fare il login', FIGMA],
    ['Collegati a Linear', LINEAR],
    ['accedi al mio account Figma', FIGMA],
    ['open Figma in the browser', FIGMA],
    ['go to YouTube please', YOUTUBE],
    ['sign me in to Linear', LINEAR],
    ['can you log in to Figma', FIGMA],
  ])('reads "%s" as nothing but a site to open', (text, url) => {
    expect(siteAskOf({ text })).toEqual({ url, isWholePhrase: true });
  });

  it.each([
    ['chiudi il terminale e poi apri Figma', FIGMA],
    ['close the dock and open YouTube', YOUTUBE],
    ['non riesci a portarmi su YouTube', YOUTUBE],
  ])('finds the site in "%s" next to other words', (text, url) => {
    expect(siteAskOf({ text })).toEqual({ url, isWholePhrase: false });
  });

  it.each([
    'non aprire YouTube',
    'non voglio aprire Figma',
    "don't open YouTube",
    'open it on GitHub',
    'apri su GitHub',
    'apri la pull request su GitHub',
    'show me the GitHub checks',
    'apri la sessione della sync di Linear',
    'come funziona Figma',
    'apri YouTube e Figma',
    'apri il calendario',
    'apri Harborline',
  ])('leaves "%s" alone', (text) => {
    expect(siteAskOf({ text })).toBeNull();
  });
});
