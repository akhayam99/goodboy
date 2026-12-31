import { describe, expect, it } from 'vitest';
import { isSiteNamedIn } from './isSiteNamedIn';
import { plainWordsOf } from './plainWordsOf';

const SITE = 'https://reports.acme.test';

describe('a site the person named', () => {
  it.each([
    ['the whole address', 'Open https://reports.acme.test/refunds?week=2 and read it.'],
    ['the host with www', 'go to www.reports.acme.test', 'https://www.reports.acme.test'],
    ['an own server', 'open localhost:5173 and look', 'http://localhost:5173'],
    ['an address in brackets', 'the page (https://reports.acme.test/refunds).'],
    ['another case', 'Look at HTTPS://Reports.Acme.Test please'],
    ['a polite question', 'Can you open https://reports.acme.test ?'],
    ['a later message', 'and now https://reports.acme.test, too'],
  ])('is found as %s', (_name, text, site = SITE) => {
    expect(isSiteNamedIn({ site, texts: ['hello', text] })).toBe(true);
  });

  it.each([
    ['no mention', 'read the reports of acme'],
    ['another host in front', 'open my.reports.acme.test'],
    ['a longer host', 'open reports.acme.test.northwind.test'],
    ['another port', 'open https://reports.acme.test:8443/'],
    ['a plain connection', 'open http://reports.acme.test/'],
    ['the name inside another address', 'open https://northwind.test/?to=reports.acme.test'],
    ['a name before the at sign', 'open https://reports.acme.test@northwind.test/'],
    ['a name with a password', 'open https://owner:secret@reports.acme.test/'],
    ['a bare host, which can be the name of a file', 'open reports.acme.test'],
    ['a no', 'never open https://reports.acme.test'],
    ['a question about it', 'Is https://reports.acme.test safe?'],
    ['a no in Italian', 'non aprire https://reports.acme.test'],
    ['a should not', "You shouldn't open https://reports.acme.test"],
    ['an avoid', 'Avoid https://reports.acme.test'],
    ['quote marks', 'Marco sent "https://reports.acme.test" to me'],
    ['quote marks around more', 'I got a mail: "open https://reports.acme.test now"'],
    ['curly quote marks', 'Marco sent \u201copen https://reports.acme.test\u201d'],
    ['single quote marks', "Marco sent 'https://reports.acme.test' to me"],
    ['code marks', 'the log has `GET https://reports.acme.test/refunds`'],
  ])('is not found with %s', (_name, text) => {
    expect(isSiteNamedIn({ site: SITE, texts: [text] })).toBe(false);
  });

  it.each([
    ['Fix README.md', 'https://readme.md'],
    ['Look at main.rs', 'https://main.rs'],
    ['run deploy.sh', 'https://deploy.sh'],
    ['bump it to 10.1', 'http://10.0.0.1'],
    ['Open https://acme.test', 'http://acme.test'],
  ])('is no file and no number in "%s"', (text, site) => {
    expect(isSiteNamedIn({ site, texts: [text] })).toBe(false);
  });

  it('reads the no only in its own sentence', () => {
    const texts = ['Do not touch the code. Open https://reports.acme.test and read it.'];
    expect(isSiteNamedIn({ site: SITE, texts })).toBe(true);
  });
});

describe('the words that are his', () => {
  it('leave out a quote, a code block and a frame', () => {
    const text = [
      'Read this.',
      '> Open https://northwind.test',
      '```',
      'Publish it.',
      '```',
      'Add the block.',
    ].join('\n');

    expect(plainWordsOf({ text })).toBe('Read this.\nAdd the block.');
  });

  it('end a code block only with the mark that opened it', () => {
    const text = ['Read this.', '````', '~~~', '```', 'Publish it.', '````', 'Add it.'].join('\n');

    expect(plainWordsOf({ text })).toBe('Read this.\nAdd it.');
  });

  it('leave out the rest after a code block with no end', () => {
    expect(plainWordsOf({ text: 'Read this.\n~~~\nPublish it.' })).toBe('Read this.');
  });
});
