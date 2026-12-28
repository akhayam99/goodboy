import { describe, expect, it } from 'vitest';
import { mailLinkSightOf } from './mailLinkSightOf';

type Params = {
  readonly address: string;
  readonly words?: string | null;
  readonly domain?: string;
  readonly isTrusted?: boolean;
};

const sightOf = ({
  address,
  words = 'See the details',
  domain = 'mail.northwind.example',
  isTrusted = true,
}: Params) => mailLinkSightOf({ link: { address, words }, sender: { domain, isTrusted } });

const toneOf = (params: Params) => sightOf(params)?.tone;

describe('mailLinkSightOf', () => {
  it('is quiet only for the site of a sender whose signature is good', () => {
    expect(sightOf({ address: 'https://pay.northwind.example/a' })).toEqual({
      tone: 'same',
      host: 'pay.northwind.example',
      note: null,
      reason: 'Same site as the sender.',
    });
    expect(sightOf({ address: 'https://northwind.example/a', isTrusted: false })).toMatchObject({
      tone: 'other',
      note: 'northwind.example',
      reason: "Can't confirm who sent this mail.",
    });
    expect(toneOf({ address: 'https://evil.example./', domain: '' })).toBe('other');
  });

  it('shows the host of another site beside the words', () => {
    expect(sightOf({ address: 'https://acme.example/a' })).toMatchObject({
      tone: 'other',
      note: 'acme.example',
      reason: 'Not the site of the sender.',
    });
    expect(sightOf({ address: 'https://acme.example/a', words: null })?.note).toBeNull();
    expect(toneOf({ address: 'https://northwind.example.acme.example/' })).toBe('other');
  });

  it.each([
    'northwind.example',
    'www.northwind.example',
    'NORTHWIND.EXAMPLE',
    'Northwind.Example',
    'https://northwind.example/pay',
    'HTTPS://Northwind.Example:443/pay',
    'https://robin@northwind.example/pay',
    'northwind\u3002example',
    'northwind\uFF0Eexample',
    'northwind\u2024example',
    'north\u200Bwind.example',
    'northwind . example',
    'northwind .example',
    'Go to northwind.example now',
    'northwind.example/pay?x=1',
    'n\u043Erthwind.example',
    'Go to Northwind.Example now',
    '@northwind.example',
    '_northwind.example_',
    'northwind.example_login',
    'northwind\u00B7example',
    'northwind\u2027example',
    'Visit northwind . example now',
    'Visit northwind .example now',
    'Visit northwind . co . uk now',
    'Thank you. Visit northwind . example now',
  ])('warns when the words say %s and the link goes elsewhere', (words) => {
    const sight = sightOf({ address: 'https://acme.example/a', words });
    expect(sight).toMatchObject({ tone: 'warning', note: 'goes to acme.example' });
  });

  it.each([
    'www.northwind.example',
    'https://NORTHWIND.example:443/other',
    'northwind . example',
    'Read invoice.pdf',
    'Thank you. See more',
    'It is done.Click here',
    'Write to robin@acme.example',
    'robin.b@acme.example',
    'Thanks Robin.It was good',
    'News \u00B7 example \u00B7 Acme',
    'eng\u00B7ita',
    'en\u00B7it\u00B7de',
    'mail_wait_time',
    'Version 2.0, e.g. this',
    'See the details \u2192',
    'Check your .env file',
    'Get your .com domain today',
    'Read more . . . now',
    'Thank you . See more',
    'Visit northwind . example now',
  ])('does not warn for the words %s when the link stays on the site', (words) => {
    expect(toneOf({ address: 'https://northwind.example/a', words })).toBe('same');
  });

  it('tells two buckets of the same region apart', () => {
    const address = 'https://harborline.s3.eu-west-1.amazonaws.com/a';
    const words = 'https://northwind.s3.eu-west-1.amazonaws.com/a';
    expect(toneOf({ address, words })).toBe('warning');
    expect(toneOf({ address, words: address })).toBe('other');
  });

  it('warns about a name before the host', () => {
    expect(sightOf({ address: 'https://northwind.example@acme.example/a' })).toMatchObject({
      tone: 'warning',
      host: 'acme.example',
    });
    expect(toneOf({ address: 'https://a:b@northwind.example/' })).toBe('warning');
  });

  it.each(['http://192.0.2.7/a', 'https://3221225991/a', 'https://0xC0000207/', 'https://[::1]/'])(
    'warns about the number %s',
    (address) => {
      expect(sightOf({ address })).toMatchObject({
        tone: 'warning',
        reason: 'The link goes to a number, not to a site with a name.',
      });
    },
  );

  it('warns about letters that look like others, the sender included', () => {
    expect(sightOf({ address: 'https://n\u043Erthwind.example/' })?.tone).toBe('warning');
    expect(sightOf({ address: 'https://n0rthwind.example/' })?.note).toBe(
      'n0rthwind.example, looks like northwind.example',
    );
    expect(sightOf({ address: 'https://m\u00FCnchen.example/' })?.reason).toBe(
      'The name of the site has letters that can look like others.',
    );
  });

  it.each([
    'https://paypal.acme.example/a',
    'https://paypal-login.example/',
    'https://paypa1.example/',
    'https://www.paypal.com.acme.example/',
    'https://paypal-login.s3.amazonaws.com/',
    'https://paypal-login.s3.eu-west-1.amazonaws.com/',
    'https://s3.amazonaws.com/paypal-login/index.html',
    'https://s3.eu-west-1.amazonaws.com/paypal-login',
    'https://sites.google.com/view/paypal-login',
  ])('warns when a known name sits in the foreign host of %s', (address) => {
    expect(sightOf({ address })?.reason).toContain('looks like PayPal');
  });

  it('knows the real site of a known name', () => {
    expect(toneOf({ address: 'https://www.paypal.com/a' })).toBe('other');
  });

  it.each([
    'https://northwind.example/go?u=//www.northwind.example/a',
    'https://northwind.example/go?u=/a/b',
    'https://northwind.example/r/https://pay.northwind.example/a',
    'https://northwind.example/a%ZZ',
  ])('stays quiet for %s, which ends on the same site', (address) => {
    expect(toneOf({ address })).toBe('same');
  });

  it('never takes a page anyone can open for the own site of its host', () => {
    const address = 'https://sites.google.com/view/acme';
    expect(sightOf({ address, domain: 'google.com' })).toMatchObject({
      tone: 'other',
      note: 'sites.google.com',
    });
    expect(toneOf({ address: 'https://mail.google.com/a', domain: 'google.com' })).toBe('same');
    expect(toneOf({ address: 'https://files.s3.amazonaws.com/a' })).toBe('other');
  });

  it('warns about plain http only when the link carries something', () => {
    expect(toneOf({ address: 'http://northwind.example/' })).toBe('same');
    expect(toneOf({ address: 'http://northwind.example/login' })).toBe('warning');
    expect(toneOf({ address: 'http://northwind.example/a?id=7' })).toBe('warning');
  });

  it.each([
    'https://click.northwind.example/a',
    'https://u7.ct.sendgrid.net/ls/click',
    'https://bit.ly/a',
    'https://northwind.example/go?to=https%3A%2F%2Facme.example%2Fa',
    'https://northwind.example/go?u=//acme.example',
    'https://northwind.example/go?u=%5C%5Cacme.example',
    'https://northwind.example/r/https://acme.example/a',
    'https://northwind.example/r/https%3A%2F%2Facme.example',
  ])('says the end of %s is unknown', (address) => {
    expect(sightOf({ address })).toMatchObject({
      tone: 'through',
      reason: 'This site counts the click and sends you on. The last site is unknown.',
    });
  });

  it('keeps the end of a very long host, where the site is', () => {
    const host = `${'northwind.example.'.repeat(8)}acme.example`;
    const sight = sightOf({ address: `https://${host}/` });
    expect(sight?.host.endsWith('.acme.example')).toBe(true);
    expect(sight?.host.length).toBe(36);
  });

  it.each(['/pay', '//acme.example/a', 'javascript:alert(1)', 'data:text/html,x', 'https://', ''])(
    'never makes a link of %s',
    (address) => {
      expect(sightOf({ address })).toBeNull();
    },
  );

  it('never says a link is safe', () => {
    const reasons = [
      'https://northwind.example/',
      'https://acme.example/',
      'https://bit.ly/a',
      'https://192.0.2.7/',
    ].map((address) => JSON.stringify(sightOf({ address })));
    expect(reasons.join(' ')).not.toMatch(/safe|secure|trusted/i);
  });
});
