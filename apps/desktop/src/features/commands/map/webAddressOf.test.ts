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
  ])('reads %s as %s', (spoken, expected) => {
    expect(webAddressOf({ spoken })).toBe(expected);
  });
});
