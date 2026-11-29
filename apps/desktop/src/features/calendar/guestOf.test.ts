import { describe, expect, it } from 'vitest';
import { guestOf } from './guestOf';

describe('guestOf', () => {
  it('keeps a name as it is, with no email to show', () => {
    expect(guestOf({ guest: 'Ada Brennan' })).toEqual({ name: 'Ada Brennan', email: null });
  });

  it('reads a name out of an address when the invite had only the address', () => {
    expect(guestOf({ guest: 'teo.marsh@northwind.test' })).toEqual({
      name: 'Teo Marsh',
      email: 'teo.marsh@northwind.test',
    });
  });

  it('keeps a bare local part as one word', () => {
    expect(guestOf({ guest: 'iris@acme.test' })).toEqual({
      name: 'Iris',
      email: 'iris@acme.test',
    });
  });

  it('does not take a name with an at sign for an address', () => {
    expect(guestOf({ guest: 'Mira @ Harborline' })).toEqual({
      name: 'Mira @ Harborline',
      email: null,
    });
  });
});
