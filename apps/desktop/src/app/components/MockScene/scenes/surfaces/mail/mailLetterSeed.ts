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

export const NOTICE_PLAIN =
  'English Hello Robin, The package registry of Cascadia moves to a new address on 9 March 2027. Until you change the address, new versions of ledger-core will not reach your team. The change takes a few minutes. Please have the name of your project at hand. Read the guide For more information, see the questions of other teams. Thank you Please do not reply to this mail.\n\nItaliano Ciao Robin, Il registro dei pacchetti di Cascadia cambia indirizzo il 9 marzo 2027. Finché non cambi indirizzo, le nuove versioni di ledger-core non arrivano al tuo gruppo. Bastano pochi minuti. Leggi la guida Per saperne di più, vedi le domande degli altri gruppi. Grazie\n\n\u65E5\u672C\u8A9E Robin \u69D8 Cascadia \u306E\u30D1\u30C3\u30B1\u30FC\u30B8\u306E\u5834\u6240\u304C 2027\u5E743\u67089\u65E5\u306B\u5909\u308F\u308A\u307E\u3059\u3002 \u6848\u5185\u3092\u8AAD\u3080 \u3042\u308A\u304C\u3068\u3046\u3054\u3056\u3044\u307E\u3059\u3002';

export const NOTICE_FORMATTED: MailText = spannedTextOf({
  pieces: [
    { title: 'English' },
    '\n\nHello Robin,\n\nThe package registry of Cascadia moves to a new address on 9 March 2027. Until you change the address, new versions of ledger-core will not reach your team.\n\nThe change takes a few minutes. Please have the name of your project at hand.\n\n',
    { words: 'Read the guide', address: 'https://cascadia.example/registry/en' },
    '\n\nFor more information, see ',
    { words: 'the questions of other teams', address: 'https://cascadia.example/registry/faq' },
    '.\n\nThank you\n\n',
    { title: 'Italiano' },
    '\n\nCiao Robin,\n\nIl registro dei pacchetti di Cascadia cambia indirizzo il 9 marzo 2027. Finché non cambi indirizzo, le nuove versioni di ledger-core non arrivano al tuo gruppo.\n\nBastano pochi minuti.\n\n',
    { words: 'Leggi la guida', address: 'https://cascadia.example/registry/it' },
    '\n\nGrazie\n\n',
    { title: '\u65E5\u672C\u8A9E' },
    '\n\nRobin \u69D8\n\nCascadia \u306E\u30D1\u30C3\u30B1\u30FC\u30B8\u306E\u5834\u6240\u304C 2027\u5E743\u67089\u65E5\u306B\u5909\u308F\u308A\u307E\u3059\u3002\n\n',
    { words: '\u6848\u5185\u3092\u8AAD\u3080', address: 'https://cascadia.example/registry/ja' },
    '\n\n\u00A9 2026 Cascadia, 4 Pine Street, Harborline',
  ],
});

export const OFFER_PLAIN = [
  'Dear Robin,',
  'To thank you for your last order at Northwind Shop, 60 days of Northwind Plus are on us. With Plus you can: Send every parcel without a limit Keep 200 GB of files next to your orders Call the support at night and on Sunday To begin, press Start and choose Plus for one person. After 60 days Plus costs 9.90 \u20AC a month. You can stop at any time.',
  'Start (https://northwindshop.example/plus/start?from=mail)',
  'Change what we send you https://northwindshop.example/mail/choices',
  'Leave this list https://northwindshop.example/mail/leave',
].join('\n');

export const OFFER_FORMATTED: MailText = spannedTextOf({
  pieces: [
    { title: '60 days of Northwind Plus, on us' },
    '\n\nDear Robin,\n\nTo thank you for your last order at Northwind Shop, 60 days of Northwind Plus are on us. With Plus you can:\n\n- Send every parcel without a limit\n- Keep 200 GB of files next to your orders\n- Call the support at night and on Sunday\n\nTo begin, press Start and choose Plus for one person.\n\n',
    { words: 'Start', address: `https://click.northwindshop.example/c/${'a7'.repeat(60)}` },
    '\n\nAfter 60 days Plus costs 9.90 \u20AC a month. You can stop at any time.\n\n',
    { title: 'Made for you' },
    '\n\n',
    {
      words:
        'Desk lamp in dark green, with a long arm\n24.90 \u20AC, was 39.90 \u20AC\nSee the lamp',
      address: 'https://northwindshop.example/items/lamp',
    },
    '\n\nOr look at ',
    { words: 'northwindshop.example/chairs', address: 'https://northwind-shop-sale.example/c' },
    '.\n\n',
    { words: 'Leave this list', address: 'https://northwindshop.example/mail/leave' },
    '\n\n\u00A9 2026 Northwind Shop, 12 Harbor Road, Harborline',
  ],
});
