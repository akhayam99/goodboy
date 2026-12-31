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

describe('a save the person asked for', () => {
  const PAGE = 'https://acme.test/doc/1';

  it.each([
    ['Add the block to the description.', 'save'],
    ['Aggiungi il blocco alla descrizione.', 'save'],
    ['Puoi aggiungere il blocco alla descrizione?', 'save'],
    ['Aggiungi il blocco in fondo alla descrizione.', 'save'],
    ['Add the table and the numbers to the description.', 'save'],
    ['Update the description with the text below.', 'save'],
    ['Please, can you update the description?', 'save'],
    ['Hey, could you please add the block to the description?', 'save'],
    ['Actualiza la descripcion.', 'save'],
    ['Ajoute le bloc dans la description.', 'save'],
    ['Aktualisiere die Beschreibung.', 'save'],
    ['Atualize a descricao.', 'save'],
    ['Save it.', 'save'],
    ['Then publish it.', 'publish'],
    ['Pubblicalo.', 'publish'],
    ['Publish the page, thanks.', 'publish'],
    ['Reply to the comment.', 'reply'],
    ['Add a comment with the numbers.', 'reply'],
    ['Add the block to the description and publish it.', 'publish'],
    [`Add the block to the description of ${PAGE}.`, 'save'],
    [`Update the ticket on ${PAGE}.`, 'save'],
  ] as const)('is read from "%s" after he opens the page', (sentence, kind) => {
    const text = `Open ${PAGE} and read it. ${sentence}`;

    expect(askedSaveOf({ quote: sentence, text })).toMatchObject({ sentence, kind });
  });

  it.each([
    [`Open ${PAGE} and put the screenshots in the description.`, 'save'],
    [`Apri ${PAGE} e aggiungi il blocco in fondo alla descrizione.`, 'save'],
    [`Update the description of ${PAGE} with the text below.`, 'save'],
    [`Publish the page ${PAGE}.`, 'publish'],
    [`Pubblica ${PAGE}.`, 'publish'],
    [`Reply to the comment on ${PAGE}.`, 'reply'],
  ] as const)('is read from the one sentence "%s"', (sentence, kind) => {
    expect(askedSaveOf({ quote: sentence, text: sentence })).toMatchObject({ sentence, kind });
  });

  it.each([
    "I'll save it.",
    'I will press Save.',
    'Leave the last click to me.',
    'Hold off on saving.',
    'Leave it unsaved.',
    'Hold on, Marco has to look at it.',
    'Marco is still on it.',
    'Salvo io.',
    'Fermati al bottone.',
    'Guardo yo.',
    "C'est moi qui enregistre.",
    'Ich speichere selbst.',
    'Eu salvo.',
    'Do not save it.',
    'Wait for my ok first.',
    'On Monday.',
    'Fix README.md.',
    'The rest is mine.',
    'Is it ready?',
    'He said: publish it.',
    'Marco wrote "publish it".',
  ])('is no request when his message also says "%s"', (rest) => {
    const quote = `Update the description on ${PAGE}.`;

    expect(askedSaveOf({ quote, text: `${quote} ${rest}` })).toBeNull();
    expect(askedSaveOf({ quote, text: `${rest}\n${quote}` })).toBeNull();
  });

  it.each([
    'next week',
    'in two days',
    'at noon',
    'this evening',
    'at the end of the day',
    'on 5 January',
    'tonight',
    'at 18:00',
    'later',
    'with Marco',
    'if the tests pass',
    'piu tardi',
    'la settimana prossima',
    'tra due ore',
    'a mezzogiorno',
    'mas tarde',
    'plus tard',
    'ce soir',
    'sp\u00e4ter',
    'mais tarde',
  ])('is not now when he says "%s"', (when) => {
    for (const sentence of [`Publish the page ${PAGE} ${when}.`, `Update ${PAGE} ${when}.`]) {
      expect(askedSaveOf({ quote: sentence, text: sentence })).toBeNull();
    }
  });

  it.each([
    'and update the README.',
    'and add them to the pull request description.',
    'and update the ticket.',
    'and update the pull request.',
    'and update the status page.',
    'and update the description.',
    'and change the title of the slide deck.',
    'e cambia il titolo della presentazione.',
    'and add a comment above the parser.',
    'and add a comment.',
    'and reply to Marco on Slack.',
    'and reply by mail.',
    'and write a summary for me.',
    'and write a summary of the page.',
    'and add a test for it.',
    'and send me the numbers.',
    'and post a summary here.',
    'and publish it.',
  ])('is no request for a page he only wants read: %s', (rest) => {
    for (const start of ['Read', 'Look at', 'Take the numbers from', 'Leggi']) {
      const sentence = `${start} ${PAGE} ${rest}`;
      expect(askedSaveOf({ quote: sentence, text: sentence })).toBeNull();
    }
  });

  it.each([
    'and add the table to the pull request description.',
    'and update the ticket.',
    'and update the status page.',
    'and change the title of the slide deck.',
    'and add a comment above the parser.',
    'and reply to Marco by mail.',
    'and add a link to the page.',
    'and attach the description to report.md.',
    'and look at the title and comment.',
    'and write a description.',
  ])('is no request for something that is not on the page: %s', (rest) => {
    const sentence = `Open ${PAGE} ${rest}`;

    expect(askedSaveOf({ quote: sentence, text: sentence })).toBeNull();
  });

  it.each([
    'The mail says this',
    'Fwd from Marco',
    '<mail>',
    '| a | b |',
    'Things to avoid:',
    'Marco wrote:\n\nHello.',
    'Do not:\n- save it',
  ])('is no request below words that are not his: %s', (above) => {
    const quote = `publish the page ${PAGE}`;

    expect(askedSaveOf({ quote, text: `${above}\n\n${quote}` })).toBeNull();
  });

  it.each([
    ['Put the screenshots in the description.', true],
    ['Add the two screenshots I attached to the description.', true],
    ['Aggiungi le immagini alla descrizione.', true],
    ['Allega i file alla descrizione.', true],
    [`Upload it to ${PAGE}.`, true],
    ['Add a line to the description.', false],
    ['Add the total of the pdf to the description.', false],
    ['Add a line about the image to the description.', false],
    ['Add the numbers of the attached file to the description.', false],
    ['Add the image caption to the description.', false],
    ['Aggiungi i numeri del file alla descrizione.', false],
    ['Reply to the comment with the image.', false],
  ])('takes the files of the message only when he says so: %s', (sentence, hasFiles) => {
    const text = `Open ${PAGE}. ${sentence}`;

    expect(askedSaveOf({ quote: sentence, text })).toMatchObject({ hasFiles });
  });

  it.each([
    ['words he never wrote', 'Add the block and publish it', `Publish ${PAGE}.`],
    ['half of his sentence', `Publish ${PAGE}`, `Publish ${PAGE} but not today`],
    ['a draft', `Write a draft on ${PAGE}.`, `Write a draft on ${PAGE}.`],
    ['a question about it', `Did you save ${PAGE}?`, `Did you save ${PAGE}?`],
    ['a page he did not write down', 'Publish it.', 'Open the page. Publish it.'],
    ['the opening sentence', `Open ${PAGE}.`, `Open ${PAGE}. Publish it.`],
    ['nothing', '', `Publish ${PAGE}.`],
  ])('is not read from %s', (_name, quote, text) => {
    expect(askedSaveOf({ quote, text })).toBeNull();
  });

  it.each([
    `You can't publish ${PAGE}.`,
    `Refuse to publish ${PAGE}.`,
    `Avoid saving ${PAGE}, I will press save.`,
    `Check with me first, then publish ${PAGE}.`,
    `Once the tests pass, publish ${PAGE}.`,
    `Solo dopo che ho letto, pubblica ${PAGE}.`,
    `I will publish ${PAGE} myself.`,
    `Open ${PAGE} and I will publish it.`,
    `Ho salvato ${PAGE} ieri.`,
    `Look at the change on ${PAGE}.`,
    `Post looks good on ${PAGE}.`,
    `Comment on ${PAGE} says it is wrong.`,
    `Comment from Marco on ${PAGE}.`,
    `The update is on ${PAGE}.`,
    `Update on ${PAGE}.`,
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
