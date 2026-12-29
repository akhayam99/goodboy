// @vitest-environment node
import type { MailMessage } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { dockJobOf } from '../components/MailReader/MailDock/dockJobOf';
import { mailLockOf } from '../rules/mailLockOf';
import { MAIL_SAMPLES, type MailSample } from '../rules/testing/MAIL_SAMPLES';
import type { MailEntry } from './mailEntryTypes';
import { mailMessageOf } from './testing/mailMessageOf';
import { mailPlacesOf } from './testing/mailPlacesOf';

type SampleParams = { readonly sample: MailSample };

type EntryParams = { readonly entry: MailEntry };

const messageOf = ({ sample }: SampleParams): MailMessage => {
  const { from, name = '', subject, text, headers = {} } = sample;
  return mailMessageOf({ from, name, subject, text, headers });
};

const dockLineOf = ({ entry }: EntryParams): string | undefined => {
  const { row, isLocked, title } = entry;
  if (row.turn !== 'yours' || isLocked) {
    return undefined;
  }
  const name = title.split(' ')[0] ?? title;
  return dockJobOf({ work: row.work, name, freeLabel: null })?.line;
};

describe('where a mail lands', () => {
  it.each(MAIL_SAMPLES)('$about', async (sample) => {
    const message = messageOf({ sample });
    const [place, ...others] = await mailPlacesOf({ messages: [message] });

    expect(others).toEqual([]);
    expect(place?.group).toBe(sample.group);
    expect(mailLockOf({ mail: message })).toBe(sample.lock ?? null);
    expect(place === undefined ? undefined : dockLineOf({ entry: place.entry })).toBe(sample.dock);
  });

  it('shows the subject of a possible lock and hides the one of a certain lock', async () => {
    for (const sample of MAIL_SAMPLES.filter(({ lock }) => lock !== undefined)) {
      const [place] = await mailPlacesOf({ messages: [messageOf({ sample })] });

      expect(place?.entry.isLocked).toBe(true);
      expect(place?.entry.subject).toBe(
        sample.lock === 'certain' ? 'A code or a sign-in link' : sample.subject,
      );
    }
  });

  it('reads an answer to a mail of mine as a person, also from a shared address', async () => {
    const mine = mailMessageOf({
      uid: 1,
      box: 'sent',
      from: 'me@harborline.example',
      to: ['desk@acme.example'],
      subject: 'Invoice 12',
      hoursAgo: 3,
    });
    const answer = mailMessageOf({
      uid: 2,
      from: 'support@acme.example',
      name: 'Acme',
      subject: 'Re: Invoice 12',
      text: 'We need the number of the order.',
      refs: [mine.id],
    });

    const places = await mailPlacesOf({ messages: [mine, answer] });

    expect(places.map(({ group }) => group)).toEqual(['For you']);
  });

  it('never offers a draft to an address nobody reads', async () => {
    const message = mailMessageOf({
      from: 'kim.olsen@fjord.example',
      name: 'Kim Olsen',
      text: 'Can you fill in the form? Please do not reply to this mail.',
    });

    const [place] = await mailPlacesOf({ messages: [message] });

    expect(place?.group).toBe('For you');
    expect(place?.entry.row.work).toBe('openMail');
  });

  it('puts the same mail of one sender in one group', async () => {
    const mails = ['Il report è pronto.', 'Il report scade domani.'].map((text, index) =>
      mailMessageOf({
        uid: index + 1,
        from: 'no-reply@acme.example',
        name: 'Acme',
        subject: `Report ${index + 1}`,
        text,
        headers: { 'list-unsubscribe': '<https://acme.example/u>' },
      }),
    );

    const places = await mailPlacesOf({ messages: mails });

    expect(places.map(({ group }) => group)).toEqual(['Newsletters', 'Newsletters']);
  });
});

describe('one address, one face', () => {
  it('draws one letter, one name and a square for one company', async () => {
    const messages = MAIL_SAMPLES.filter(({ from }) => from === 'assistenza@acmepay.example').map(
      (sample, index) => ({ ...messageOf({ sample }), uid: index + 1, id: `mail-${index + 1}` }),
    );

    const places = await mailPlacesOf({ messages });

    expect(places).toHaveLength(2);
    expect(places.map(({ entry }) => entry.title)).toEqual(['Acme Pay', 'Acme Pay']);
    expect(places.map(({ entry }) => entry.face)).toMatchObject([
      { glyph: 'company', name: 'Acme Pay' },
      { glyph: 'company', name: 'Acme Pay' },
    ]);
  });

  it('keeps the name of each person who writes through one service address', async () => {
    const messages = ['Nora Vale', 'Sam Keller'].map((name, index) =>
      mailMessageOf({
        uid: index + 1,
        from: 'notifications@docs.example',
        name,
        subject: `${name} left a comment`,
      }),
    );

    const places = await mailPlacesOf({ messages });

    expect(places.map(({ entry }) => entry.title).sort()).toEqual(['Nora Vale', 'Sam Keller']);
    expect(new Set(places.map(({ entry }) => entry.face.name)).size).toBe(1);
  });

  it('gives no known name to a mail whose signature failed', async () => {
    const good = mailMessageOf({ uid: 1, from: 'desk@fjord.example', name: 'Fjord Desk' });
    const bad = mailMessageOf({ uid: 2, from: 'desk@fjord.example', isVerified: false });

    const places = await mailPlacesOf({ messages: [good, bad] });

    expect(places.map(({ entry }) => entry.title).sort()).toEqual([
      'Fjord Desk',
      'desk@fjord.example',
    ]);
  });
});
