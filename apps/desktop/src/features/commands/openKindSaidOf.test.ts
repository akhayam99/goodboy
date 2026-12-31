import { describe, expect, it } from 'vitest';
import { openKindSaidOf } from './openKindSaidOf';

describe('what the person says is open', () => {
  it.each([
    ['ask about this mail what they want', 'mail'],
    ['chiedi su questa mail cosa vogliono', 'mail'],
    ['ask about this e-mail', 'mail'],
    ['look into this thread', 'thread'],
    ['indaga su questo thread', 'thread'],
    ['look into this Slack thread', 'thread'],
    ['cherche dans cette conversation', 'thread'],
    ['Fido, can you look into this mail', 'mail'],
    ['fai una domanda su questa mail', 'mail'],
    ['stell eine Frage zu diesem Thread', 'thread'],
    ['pregunta sobre este hilo', 'thread'],
    ['analizza questa mail', 'mail'],
  ])('hears "%s"', (said, kind) => {
    expect(openKindSaidOf({ said })).toBe(kind);
  });

  it.each([
    ['look into this'],
    ['ask if the mail server is down'],
    ['ask who sent the mail about this bug'],
    ['look into this mailbox bug'],
    ['ask if they answered that mail'],
    ['chiedi se ha letto quella mail'],
    ['ask who will look into this mail'],
    ['ask about this bug, is it the one of this mail'],
    ['chiedi su questo bug se questa mail lo spiega'],
    [''],
  ])('hears none in "%s"', (said) => {
    expect(openKindSaidOf({ said })).toBeNull();
  });
});
