import type { MailText } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { mailBlocksOf } from './mailBlocksOf';
import { mailLinkEndsOf } from './mailLinkEndsOf';
import { spannedTextOf } from './testing/spannedTextOf';

type ReadParams = { readonly read: MailText };

const drawnOf = ({ read }: ReadParams) =>
  mailBlocksOf({ text: read.text, spans: read.spans, isCut: read.isTextCut }).map(
    ({ kind, runs }) =>
      `${kind}: ${runs.map(({ text, link }) => (link === null ? text : `<${text}>`)).join('')}`,
  );

type PlainParams = { readonly text: string };

const plainOf = ({ text }: PlainParams): MailText => ({ text, spans: null, isTextCut: false });

const LONG = `https://northwind.example/activity/${'a1b2'.repeat(500)}`;

describe('mailBlocksOf', () => {
  it('draws the words of a link and never its address', () => {
    const read = spannedTextOf({
      pieces: [
        'Hello Robin,\n\n',
        { words: 'See the payment', address: LONG },
        ' today.\n\n',
        { words: 'https://northwind.example/', address: 'https://northwind.example/' },
      ],
    });
    expect(drawnOf({ read })).toEqual([
      'paragraph: Hello Robin,',
      'paragraph: <See the payment> today.',
      'paragraph: <northwind.example>',
    ]);
  });

  it('keeps titles and lists apart from the text', () => {
    const read = spannedTextOf({
      pieces: [
        { title: 'December' },
        '\n\nTwo things:\n\n- One\n- ',
        { words: 'Two', address: 'https://acme.example/2' },
        '\n\n-\n\nThree\n\n1. Four\n\n',
        { title: `${'long '.repeat(60)}end` },
      ],
    });
    expect(drawnOf({ read })).toEqual([
      'title: December',
      'paragraph: Two things:',
      'item: One',
      'item: <Two>',
      'item: Three',
      'item: Four',
      `paragraph: ${'long '.repeat(60)}end`,
    ]);
  });

  it('keeps the long numbers of a formatted list, and a year in a plain text', () => {
    const list = '99. Ninety\n\n100. Hundred\n\n10007. Last';
    const year = 'It opens in December\n2027. See you there';
    const marks = mailBlocksOf({ text: list, spans: [], isCut: false }).map(({ mark }) => mark);
    expect(marks).toEqual(['99.', '100.', '10007.']);
    expect(drawnOf({ read: plainOf({ text: year }) })).toEqual([`paragraph: ${year}`]);
  });

  it('finds the title inside a link that holds a whole card', () => {
    const text = 'Lamp\n\nA small lamp\n\n(https://acme.example/1)\n\nBye';
    const read: MailText = {
      text,
      spans: [
        { kind: 'link', from: 0, to: 18, end: 44 },
        { kind: 'title', from: 0, to: 4, end: 4 },
      ],
      isTextCut: false,
    };
    expect(drawnOf({ read })).toEqual([
      'title: <Lamp>',
      'paragraph: <A small lamp>',
      'paragraph: Bye',
    ]);
  });

  it('makes every line of the words of a link pressable, with one note at the end', () => {
    const words = 'Desk lamp\n24.90\n\nSee the offer';
    const read = spannedTextOf({ pieces: [{ words, address: 'https://acme.example/1' }, ' Bye'] });
    const blocks = mailBlocksOf({ text: read.text, spans: read.spans, isCut: false });
    const ends = mailLinkEndsOf({ blocks });
    const links = blocks.flatMap(({ runs }) => runs).filter(({ link }) => link !== null);
    expect(links.map((run) => [run.text, ends.has(run)])).toEqual([
      ['Desk lamp', false],
      ['24.90', false],
      ['See the offer', true],
    ]);
    expect(links.map(({ link }) => link?.words)).toEqual([words, words, words]);
  });

  it('drops picture links, unless the mail has nothing else to press', () => {
    const picture = { words: '', address: 'https://acme.example/p' };
    const named = { words: 'Pay now', address: 'https://acme.example/n' };
    const leave = { words: 'Unsubscribe', address: 'https://acme.example/u' };
    expect(drawnOf({ read: spannedTextOf({ pieces: ['a ', picture, ' b\n\n', named] }) })).toEqual([
      'paragraph: a b',
      'paragraph: <Pay now>',
    ]);
    expect(
      drawnOf({ read: spannedTextOf({ pieces: [picture, '\n\n', picture, '\n\n', leave] }) }),
    ).toEqual(['paragraph: <Image link>', 'paragraph: <Unsubscribe>']);
  });

  it('never makes a link of an address that is not a web address', () => {
    const read = spannedTextOf({
      pieces: [
        { words: 'One', address: 'javascript:alert(1)' },
        ' ',
        { words: 'Two', address: '/pay' },
      ],
    });
    expect(drawnOf({ read })).toEqual(['paragraph: One Two']);
  });

  it('reads the addresses of a plain mail and takes the brackets away', () => {
    const text = [
      'Weekly notes\n( https://acme.example/w?id=1 )',
      'See the plan (https://acme.example/plan)',
      'Look at <https://acme.example/a>, or at https://acme.example/b.',
      'Go here:\n(https://acme.example/c)',
      '(\nhttps://acme.example/d\n)',
    ].join('\n\n');
    expect(drawnOf({ read: plainOf({ text }) })).toEqual([
      'paragraph: <Weekly notes>',
      'paragraph: <See the plan>',
      'paragraph: Look at <acme.example/a>, or at <acme.example/b>.',
      'paragraph: Go here:\n<acme.example/c>',
      'paragraph: <acme.example/d>',
    ]);
  });

  it('joins the lines a sender broke at a fixed width, and no other', () => {
    const text = [
      'The new year is a busy time and you may still be trying to make',
      'it back home from the holidays. Here are four notes that can help',
      'you prepare.',
      '',
      'Order 118',
      'Total 24.90',
      '',
      '- The first point is long enough to be broken by the sender at',
      '  this width',
      '- Second',
      '',
      '> A quoted line that is long enough to look broken by its sender',
      '> and goes on',
    ].join('\n');
    expect(drawnOf({ read: plainOf({ text }) })).toEqual([
      'paragraph: The new year is a busy time and you may still be trying to make it back home from the holidays. Here are four notes that can help you prepare.',
      'paragraph: Order 118\nTotal 24.90',
      'item: The first point is long enough to be broken by the sender at\n  this width',
      'item: Second',
      'paragraph: > A quoted line that is long enough to look broken by its sender\n> and goes on',
    ]);
  });

  it('makes no link of an address the cut went through', () => {
    const read = { ...plainOf({ text: 'Go to https://acme.example/lo' }), isTextCut: true };
    expect(drawnOf({ read })).toEqual(['paragraph: Go to acme.example/lo']);
  });

  it('keeps a word of 400 letters and drops a line of dashes', () => {
    const word = 'w'.repeat(400);
    expect(drawnOf({ read: plainOf({ text: `${word}\n\n----------\n\nBye` }) })).toEqual([
      `paragraph: ${word}`,
      'paragraph: Bye',
    ]);
  });
});
