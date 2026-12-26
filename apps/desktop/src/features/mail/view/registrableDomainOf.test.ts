import { describe, expect, it } from 'vitest';
import { registrableDomainOf } from './registrableDomainOf';

describe('the part of a domain one owner holds', () => {
  it.each([
    ['mail.acme.example', 'acme.example'],
    ['news.northwind.co.uk', 'northwind.co.uk'],
    ['www.northwind.edu.au', 'northwind.edu.au'],
    ['northwind.github.io', 'northwind.github.io'],
    ['a.cascadia.vercel.app', 'cascadia.vercel.app'],
    ['github.io', 'github.io'],
  ])('reads %s as %s', (domain, owner) => {
    expect(registrableDomainOf({ domain })).toBe(owner);
  });
});
