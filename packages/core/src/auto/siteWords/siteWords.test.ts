import { describe, expect, it } from 'vitest';
import { askedSaveOf } from './askedSaveOf';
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

describe('a save the person asked for', () => {
  it.each([
    ['Add the block to the description.', 'save'],
    ['Aggiungi il blocco alla descrizione.', 'save'],
    ['Puoi aggiungere il blocco alla descrizione?', 'save'],
    ['Reply to the customer with the dates.', 'reply'],
    ['Pubblica il riassunto nella pagina.', 'publish'],
    ['Open https://acme.test/doc/1 and put the screenshots in the description.', 'save'],
    ['Apri la pagina e aggiungi il blocco in fondo alla descrizione.', 'save'],
    ['Take the numbers and add them to https://acme.test/doc/1.', 'save'],
    ['Add the table and the numbers to the pull request description.', 'save'],
    ['Change the title to Refunds.', 'save'],
    ['Pubblicalo.', 'publish'],
    ['Attach the file to the description.', 'save'],
    ['Please, can you update the description?', 'save'],
    ['Write the answer and send it.', 'send'],
    ['Add a comment with the numbers.', 'reply'],
    ['Then publish it.', 'publish'],
  ] as const)('is read from "%s"', (sentence, kind) => {
    expect(askedSaveOf({ quote: sentence, text: `Look at the page. ${sentence}` })).toMatchObject({
      sentence,
      kind,
    });
  });

  it.each([
    ['Put the block at the end of https://acme.test/doc/1. Do not save it.', 0],
    ['Open https://acme.test/doc/1. Publish it. Wait for my ok first.', 1],
    ["Open https://acme.test/doc/1. Publish it. Don't press anything before I say so.", 1],
    ['Open https://acme.test/doc/1. Publish it. On Monday.', 1],
    ['Things to avoid:\npublish it', 1],
    ['Marco wrote:\npublish it', 1],
    ['Marco wrote:\n\nHello.\npublish it', 2],
    ['Do not:\n- save it\n- publish it', 2],
    ['Fix README.md. Publish it.', 1],
  ])('is no request when the rest of the message holds it back: %s', (text, at) => {
    const quote = text.split(/\n+|(?<=\.) /)[at] ?? '';

    expect(quote).not.toBe('');
    expect(askedSaveOf({ quote, text })).toBeNull();
  });

  it.each([
    'Read https://acme.test/doc/1 and update the README.',
    'Leggi https://acme.test/doc/1 e aggiorna il README.',
    'Take the numbers from https://acme.test/doc/1 and add them to report.md.',
    'Read https://acme.test/doc/1 and write a summary for me.',
    'Read https://acme.test/doc/1 and write a summary of the page.',
    'Read https://acme.test/doc/1 and write a description.',
    'Read https://acme.test/doc/1 and add a test for it.',
    'Read https://acme.test/doc/1 and send me the numbers.',
    'Read https://acme.test/doc/1 and post a summary here.',
    'Read https://acme.test/doc/1, fix the README and publish it.',
    'Look at the title and comment thread on https://acme.test/doc/1.',
    'Look at the title and comment.',
    'Post looks good on https://acme.test/doc/1.',
    'Post 42 needs a title.',
    'Comment looks wrong on https://acme.test/doc/1, fix it.',
    'Comment on https://acme.test/doc/1 says it is wrong.',
    'Publish it tonight.',
    'Publish it on Monday.',
    'Publish the page at 18:00.',
    'Publish the page at 6 pm.',
    'Publish it as long as the tests pass.',
    'Publish the page provided the tests pass.',
    'Pubblica stasera.',
    'Pubblica la pagina stasera.',
    'Attach the description to report.md.',
    'Write to Marco a summary of the long story of the page.',
  ])('is no request for the page in "%s"', (sentence) => {
    expect(askedSaveOf({ quote: sentence, text: sentence })).toBeNull();
  });

  it.each([
    ['Attach report.pdf to the description.', true],
    ['Allega i file alla descrizione.', true],
    ['Put the screenshots in the description.', true],
    ['Aggiungi le immagini alla descrizione.', true],
    ['Upload it to https://acme.test/doc/1.', true],
    ['Add a line to the description.', false],
    ['Update the image title in the description.', false],
    ['Reply to the customer with the dates.', false],
  ])('takes the files of the message only when he says so: %s', (sentence, hasFiles) => {
    expect(askedSaveOf({ quote: sentence, text: sentence })).toMatchObject({ hasFiles });
  });

  it.each([
    ['words he never wrote', 'Add the block and publish it', 'Add the block.'],
    ['half of his sentence', 'Add the block', 'Add the block but not today'],
    ['a sentence that waits', 'Add the block, then wait.', 'Add the block, then wait.'],
    ['a draft', 'Write a draft of the block.', 'Write a draft of the block.'],
    ['a no', "Don't save the block.", "Don't save the block."],
    ['a no in Italian', 'Scrivi il blocco ma non salvare.', 'Scrivi il blocco ma non salvare.'],
    ['a question about it', 'Did you save the block?', 'Did you save the block?'],
    ['no act at all', 'The block is long.', 'The block is long.'],
    ['nothing', '', 'Add the block.'],
    ['a passage somebody else wrote', 'Marco wrote "publish it".', 'Marco wrote "publish it".'],
  ])('is not read from %s', (_name, quote, text) => {
    expect(askedSaveOf({ quote, text })).toBeNull();
  });

  it.each([
    "You can't publish it.",
    "You shouldn't publish it.",
    "You mustn't send it.",
    'Refuse to publish it.',
    'Evita di pubblicare la pagina.',
    'Avoid saving, I will press save.',
    'Check with me first, then publish it.',
    'Let me see it first, then publish it.',
    'Once the tests pass, publish it.',
    'After Marco approves, publish it.',
    'Dopo il mio ok pubblica la pagina.',
    'Solo dopo che ho letto, pubblica.',
    'He said: publish it.',
    'Lui ha detto: pubblica.',
    'I will publish it myself.',
    'Open the page and I will publish it.',
    'Ho salvato la pagina ieri.',
    'Ho aggiornato la descrizione.',
    'Tell me what the comment says.',
    'Read the post and sum it up.',
    'Look at the change on https://acme.test/ledger-core/pull/42.',
    'Guarda la modifica nella pagina.',
    'Comment from Marco says that it is wrong.',
    'The update is on the page.',
  ])('is no request in "%s"', (sentence) => {
    expect(askedSaveOf({ quote: sentence, text: sentence })).toBeNull();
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
