import { describe, expect, it } from 'vitest';
import { isAddressSaid } from './isAddressSaid';

describe('isAddressSaid', () => {
  it.each([
    ['https://www.youtube.com/', 'apri YouTube'],
    ['https://youtube.com', 'apri you tube'],
    ['https://www.figma.com/login', 'collegati a Figma'],
    ['https://harborline.example/', 'apri harborline punto example'],
    ['https://harborline.example/orders', 'open harborline.example/orders.'],
    ['http://localhost:3000/settings', 'open the settings page'],
    ['https://harborline.example/Orders?key=ABC', 'open Harborline.Example/Orders?key=ABC'],
  ])('knows %s from "%s"', (url, said) => {
    expect(isAddressSaid({ url, said })).toBe(true);
  });

  it.each([
    ['https://harborline.com/', 'apri Harborline'],
    ['https://www.youtube.com/watch?v=1', 'apri YouTube'],
    ['https://harborline.example/collect?t=1', 'open harborline.example'],
    ['https://acme.example/', 'open notacme.example'],
    ['https://harborline.example/Orders?key=ABC', 'open harborline.example/orders?key=abc'],
    ['https://www.figma.com/', 'open that'],
  ])('does not know %s from "%s"', (url, said) => {
    expect(isAddressSaid({ url, said })).toBe(false);
  });
});
