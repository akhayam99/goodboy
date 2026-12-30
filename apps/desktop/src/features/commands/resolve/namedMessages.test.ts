import { describe, expect, it } from 'vitest';
import type { ArgResult } from './argResult';
import type { IndexEntry } from './indexEntry';
import { kindNounOf } from './kindNounOf';
import type { ObjectArgKind } from './objectArgKinds';
import { resolveEntryArg } from './resolveEntryArg';
import { withoutKindNounOf } from './withoutKindNounOf';

type EntryParams = {
  readonly value: string;
  readonly label: string;
  readonly secondary: string;
};

type NameParams = {
  readonly spoken: string;
  readonly kind: ObjectArgKind;
  readonly entries: ReadonlyArray<IndexEntry>;
};

const entryOf = ({ value, label, secondary }: EntryParams): IndexEntry => ({
  value,
  label,
  secondary: [secondary],
  detail: null,
  sessionId: null,
  projectId: null,
  activityAt: 1,
});

const MAILS = [
  entryOf({ value: 'dana', label: 'Dana Reed', secondary: 'Rollout on Friday' }),
  entryOf({ value: 'omar', label: 'Omar Haddad', secondary: 'Ledger numbers' }),
];
const THREADS = [
  entryOf({ value: 'ada', label: '#payments-api', secondary: 'Ada' }),
  entryOf({ value: 'omar', label: '#notify-relay', secondary: 'Omar' }),
];

const named = ({ spoken, kind, entries }: NameParams): ArgResult =>
  resolveEntryArg({
    argName: kind,
    spoken: withoutKindNounOf({ spoken, kind, entries }).spoken,
    noun: kindNounOf({ kind }),
    entries,
    risk: 'act',
    isNumeric: false,
  });

describe('a mail or a Slack thread named with its kind', () => {
  it.each([
    'Dana',
    'the mail of Dana',
    'the email from Dana',
    'la mail di Dana',
    "l'email di Dana",
  ])('finds the mail for "%s"', (spoken) => {
    expect(named({ spoken, kind: 'mail', entries: MAILS })).toEqual({
      kind: 'value',
      value: 'dana',
    });
  });

  it.each(['Ada', 'the Slack thread of Ada', 'the thread from Ada', 'il thread di Ada su Slack'])(
    'finds the thread for "%s"',
    (spoken) => {
      expect(named({ spoken, kind: 'thread', entries: THREADS })).toEqual({
        kind: 'value',
        value: 'ada',
      });
    },
  );

  it('still finds nobody for a name that is not there', () => {
    expect(named({ spoken: 'the mail of Priya', kind: 'mail', entries: MAILS }).kind).toBe(
      'notFound',
    );
    expect(
      named({ spoken: 'the Slack thread of Priya', kind: 'thread', entries: THREADS }).kind,
    ).toBe('notFound');
  });
});
