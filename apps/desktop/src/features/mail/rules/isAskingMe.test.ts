import { describe, expect, it } from 'vitest';
import { isAskingMe } from './isAskingMe';
import { MAIL_CONTEXT } from './testing/MAIL_CONTEXT';
import { mailOf } from './testing/mailOf';

type AskParams = Parameters<typeof mailOf>[0];

const isAsking = (params: AskParams) => isAskingMe({ mail: mailOf(params), context: MAIL_CONTEXT });

describe('isAskingMe', () => {
  it.each([
    'il certificato della sandbox scade domani e i test si fermano tutti',
    'still seeing 429s here',
    "we're holding our deploy until you tell us it is safe",
    'Mi mancano ancora le ricevute di novembre.',
    'Grazie! Mi confermi anche le firme entro domani',
  ])('counts a request with no question mark: %s', (text) => {
    expect(isAsking({ text })).toBe(true);
  });

  it.each([
    'Perfect, thanks a lot!',
    'Tutto a posto, non deve fare nulla.',
    'FYI the status page was down, who knew? All fixed now.',
    'No need to reply, the rollout is done.',
    'Here are the notes of the week. No answer needed.',
    'The report is in the folder, no response required.',
    '',
  ])('leaves out a mail that says nothing is needed: %s', (text) => {
    expect(isAsking({ text })).toBe(false);
  });

  it('counts a copy only when it names me', () => {
    const copy = { to: ['sam@acme.example'], cc: ['me@harborline.example'] };
    expect(isAsking({ ...copy, text: 'Sam, can you send it?' })).toBe(false);
    expect(isAsking({ ...copy, text: 'Robin, can you send it?' })).toBe(true);
  });

  it('counts a mail to a group only when it asks the group to act', () => {
    const to = ['team@harborline.example'];
    expect(isAsking({ to, text: 'Mettete le vostre date nel foglio entro il 10.' })).toBe(true);
    expect(isAsking({ to, text: 'The coffee machine is back.' })).toBe(false);
  });

  it('leaves out a cold offer from a stranger, not from someone I know', () => {
    const text = 'Teams like yours save hours. Open to a quick demo?';
    expect(isAsking({ from: 'kim@unknown.example', text })).toBe(false);
    expect(isAsking({ text })).toBe(true);
  });

  it('reads a name with regex signs as plain text', () => {
    const context = { ...MAIL_CONTEXT, myNames: ['R.(o)'] };
    const mail = mailOf({ to: ['sam@acme.example'], text: 'Rx(o) can you?' });
    expect(isAskingMe({ mail, context })).toBe(false);
  });
});
