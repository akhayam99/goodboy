import { describe, expect, it } from 'vitest';
import { webAddressOf } from './webAddressOf';

describe('webAddressOf', () => {
  it.each([
    ['localhost:3000/settings', 'http://localhost:3000/settings'],
    ['localhost:3000 / settings', 'http://localhost:3000/settings'],
    ['127.0.0.1:8080', 'http://127.0.0.1:8080/'],
    ['docs.acme.example/webhooks', 'https://docs.acme.example/webhooks'],
    ['https://docs.acme.example', 'https://docs.acme.example/'],
    ['file:///etc/hosts', null],
    ['', null],
    ['YouTube', 'https://www.youtube.com/'],
    ['il sito di Figma', 'https://www.figma.com/'],
    ['www.youtube.com', 'https://www.youtube.com/'],
    ['harborline punto example slash orders', 'https://harborline.example/orders'],
    ['localhost 3000', 'http://localhost:3000/'],
    ['http://intranet/wiki', 'http://intranet/wiki'],
    ['Harborline', null],
    ['Harborline and YouTube', null],
    ['the docs address', null],
  ])('reads %s as %s', (spoken, expected) => {
    expect(webAddressOf({ spoken })).toBe(expected);
  });
});
