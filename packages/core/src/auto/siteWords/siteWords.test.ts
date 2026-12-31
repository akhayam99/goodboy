import { describe, expect, it } from 'vitest';
import { askedSaveOf } from './askedSaveOf';
import { isSiteNamedIn } from './isSiteNamedIn';

const SITE = 'https://reports.acme.test';

describe('a site the person named', () => {
  it.each([
    ['the whole address', 'Open https://reports.acme.test/refunds?week=2 and read it.'],
    ['the bare host', 'go to reports.acme.test'],
    ['another case', 'Look at Reports.Acme.Test please'],
    ['a later message', 'and now reports.acme.test, too'],
  ])('is found as %s', (_name, text) => {
    expect(isSiteNamedIn({ site: SITE, texts: ['hello', text] })).toBe(true);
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
    ['a no', 'never open reports.acme.test'],
    ['a no in Italian', 'non aprire reports.acme.test'],
  ])('is not found with %s', (_name, text) => {
    expect(isSiteNamedIn({ site: SITE, texts: [text] })).toBe(false);
  });

  it('reads the no only in its own sentence', () => {
    const texts = ['Do not touch the code. Open reports.acme.test and read it.'];
    expect(isSiteNamedIn({ site: SITE, texts })).toBe(true);
  });
});

describe('a save the person asked for', () => {
  it.each([
    ['Add the block to the description.', 'save'],
    ['Aggiungi il blocco alla descrizione.', 'save'],
    ['Puoi aggiungere il blocco alla descrizione?', 'save'],
    ['Reply to the customer with the dates.', 'send'],
    ['Pubblica il riassunto nel report.', 'send'],
  ] as const)('is read from "%s"', (sentence, kind) => {
    expect(askedSaveOf({ quote: sentence, text: `Look at the page. ${sentence}` })).toEqual({
      sentence,
      kind,
    });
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
  ])('is not read from %s', (_name, quote, text) => {
    expect(askedSaveOf({ quote, text })).toBeNull();
  });
});
