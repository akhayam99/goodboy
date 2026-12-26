import { describe, expect, it } from 'vitest';
import { pageLinkOf } from './pageLinkOf';
import type { BrowserPageLink } from './types';

type LinkParams = {
  readonly title: string;
  readonly isHeading?: boolean;
  readonly isInView?: boolean;
};

const linkOf = ({ title, isHeading = true, isInView = true }: LinkParams): BrowserPageLink => ({
  title,
  url: `https://acme.test/${encodeURIComponent(title)}`,
  isHeading,
  isInView,
});

const home = linkOf({ title: 'Home', isHeading: false });
const channel = linkOf({ title: 'Harborline engineering channel', isHeading: false });
const retries = linkOf({ title: 'Webhook retries explained' });
const signing = linkOf({ title: 'Signing keys for ledger-core' });
const rounding = linkOf({ title: 'Rounding rules in exports', isInView: false });

const links = [home, retries, channel, signing, rounding];

describe('pageLinkOf', () => {
  it('counts the titles of the list, never the menu or the author between two of them', () => {
    expect(pageLinkOf({ links, position: 1 })).toBe(retries);
    expect(pageLinkOf({ links, position: 2 })).toBe(signing);
  });

  it('counts from the first title on screen after a scroll', () => {
    const scrolled = [{ ...retries, isInView: false }, signing, { ...rounding, isInView: true }];

    expect(pageLinkOf({ links: scrolled, position: 1 })).toBe(signing);
  });

  it('reaches a title below the fold when the screen shows fewer', () => {
    expect(pageLinkOf({ links, position: 3 })).toBe(rounding);
    expect(pageLinkOf({ links, position: 9 })).toBeNull();
  });

  it('keeps counting below the fold from the first title on screen, never from the top', () => {
    const scrolled = [{ ...retries, isInView: false }, signing, rounding];

    expect(pageLinkOf({ links: scrolled, position: 2 })).toBe(rounding);
    expect(pageLinkOf({ links: scrolled, position: 3 })).toBeNull();
  });

  it('counts the long links on a page with no headings', () => {
    expect(pageLinkOf({ links: [home, channel], position: 1 })).toBe(channel);
  });

  it('finds a link by the words of its title, heard a little wrong too', () => {
    expect(pageLinkOf({ links, words: 'the one about signing' })).toBe(signing);
    expect(pageLinkOf({ links, words: 'webook retries' })).toBe(retries);
  });

  it('opens nothing for words that are not on the page', () => {
    expect(pageLinkOf({ links, words: 'quarterly invoices' })).toBeNull();
    expect(pageLinkOf({ links, words: '  ' })).toBeNull();
    expect(pageLinkOf({ links })).toBeNull();
  });
});
