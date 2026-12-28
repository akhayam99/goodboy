import type { MailText } from '@goodboy/types';
import { spannedTextOf } from '../../../../../../features/mail/view/testing/spannedTextOf';

const TRACK = `https://northwindpay.example/activity/${'8f2c41d7'.repeat(40)}?source=mail`;

export const LETTER_FORMATTED: MailText = spannedTextOf({
  pieces: [
    'Hello Robin,\n\nyou paid 24.90 \u20AC to Acme Cloud on 26 December. The money leaves your account in two days.\n\n',
    { title: 'What you bought' },
    '\n\n- One seat of Acme Cloud, December\n- Storage for ledger-core, 40 GB, with the backups of notify-relay and payments-api that you turned on last week\n- ',
    { words: 'The invoice', address: 'https://billing.acme.example/invoice/118' },
    '\n\n',
    { words: 'See the payment details', address: TRACK },
    '\n\n',
    { title: 'Something wrong?' },
    '\n\nTell us within 14 days. You can ',
    { words: 'open a case', address: `https://click.northwindpay.example/ls/${'k3'.repeat(60)}` },
    ' or read ',
    { words: 'northwindpay.example/help', address: 'https://cascadia-help.example/start' },
    '. Our office is on ',
    { words: 'the map', address: 'https://192.0.2.7/map' },
    '.\n\n',
    { words: '', address: 'https://northwindpay.example/app' },
    '\n\nYou received this mail because you have an account at Northwind Pay.\n\n',
    { words: 'Unsubscribe', address: 'https://northwindpay.example/leave' },
    ' ',
    { words: 'Privacy policy', address: 'https://northwindpay.example/privacy' },
    '\n\n\u00A9 2026 Northwind Pay, 12 Harbor Road, Harborline',
  ],
});

export const LETTER_PLAIN: MailText = {
  text: [
    'Weekly notes\n( https://cascadianotes.example/?campaign=59930_2026-12-27&medium=newsletter&source=weekly )',
    'The new year is a busy time and you may still be trying to make\nit back home from the holidays. Here are the notes that can help\nyou prepare for it.',
    `Flights board\n( https://cascadianotes.example/posts/flights-board?campaign=${'59930'.repeat(60)} )\nKnow why your flight is late, not only that it is.`,
    `The whole list: https://cascadianotes.example/list/${'q7'.repeat(1000)}`,
    `A word that never ends: ${'harborline'.repeat(40)}`,
    '-----------------------------',
    'To leave this list, unsubscribe at https://cascadianotes.example/leave',
  ].join('\n\n'),
  spans: null,
  isTextCut: false,
};
