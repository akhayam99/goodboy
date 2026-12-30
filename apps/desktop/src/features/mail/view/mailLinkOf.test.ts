import { describe, expect, it } from 'vitest';
import { mailLinkOf } from './mailLinkOf';

const linkOf = (id: string) => mailLinkOf({ message: { id } });

describe('mailLinkOf', () => {
  it('is the address that opens the mail on a Mac', () => {
    expect(linkOf('refund-1@northwind.example')).toBe('message:%3Crefund-1%40northwind.example%3E');
  });

  it('writes the signs an address cannot hold', () => {
    expect(linkOf('a%b#c?d/e@northwind.example')).toBe(
      'message:%3Ca%25b%23c%3Fd%2Fe%40northwind.example%3E',
    );
  });

  it('names nobody on a host, whatever the sender put in the id', () => {
    expect(linkOf('a.!@channel*~bug')).toBe('message:%3Ca.%21%40channel%2A%7Ebug%3E');
  });

  it.each([
    ['a mail with no Message-ID', 'uid:inbox:12'],
    ['an id that was cut', `${'a'.repeat(500)}`],
    ['an id that holds a bracket', 'a<b@northwind.example'],
    ['an id that is not plain', 'é@northwind.example'],
    ['an empty id', ''],
  ])('gives none for %s', (_, id) => {
    expect(linkOf(id)).toBeNull();
  });
});
