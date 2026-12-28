import { isCompanySender } from '../rules/isCompanySender';
import { lastHostEventOf } from './lastHostEventOf';
import type { MailFace } from './mailEntryTypes';
import type { MailKnownSender, MailViewRow } from './mailViewTypes';

type Params = {
  readonly row: MailViewRow;
  readonly known: MailKnownSender | null;
  readonly isImitation: boolean;
};

export const mailFaceOf = ({ row, known, isImitation }: Params): MailFace => {
  const message = row.mails.filter((mail) => mail.box === 'inbox').at(-1) ?? null;
  const own = row.sender.name === '' ? row.sender.address : row.sender.name;
  if (isImitation) {
    return { glyph: 'warning', name: own, message };
  }
  const name = known === null || known.name === '' ? own : known.name;
  if (row.kind === 'private') {
    return { glyph: 'lock', name, message };
  }
  if (row.kind === 'meeting') {
    return { glyph: 'calendar', name, message };
  }
  if (row.kind === 'code') {
    const repo = lastHostEventOf({ mails: row.mails })?.repo ?? '';
    return { glyph: repo.startsWith('gitlab:') ? 'gitlab' : 'github', name, message };
  }
  const isPerson =
    known?.isPerson ?? (row.kind === 'person' && !isCompanySender({ from: row.sender }));
  return { glyph: isPerson || message === null ? 'person' : 'company', name, message };
};
