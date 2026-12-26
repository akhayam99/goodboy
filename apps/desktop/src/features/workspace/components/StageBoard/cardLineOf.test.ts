// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { Play } from '@goodboy/ui/icons';
import type { CardNow } from './cardNowOf';
import { cardLineOf } from './cardLineOf';
import type { DynamicAction } from './StageBoardCard/useDynamicActions';

type ActionParams = Pick<DynamicAction, 'key'> & Partial<DynamicAction>;

const actionOf = ({ key, ...rest }: ActionParams): DynamicAction => ({
  key,
  icon: Play,
  tone: 'primary',
  label: key,
  onClick: () => undefined,
  ...rest,
});

const asks: CardNow = {
  words: '1 question for you',
  tone: 'warning',
  reason: 'open-question',
  isLive: false,
};

const runs: CardNow = { words: '1 agent running', tone: 'info', reason: null, isLive: true };

describe('cardLineOf', () => {
  it('has no line without news and without an action', () => {
    expect(cardLineOf({ now: null, attention: null, actions: [] })).toBeNull();
  });

  it('makes the words press the action that answers them, never a second button', () => {
    const questions = actionOf({ key: 'questions' });
    const line = cardLineOf({ now: asks, attention: null, actions: [questions] });

    expect(line).toMatchObject({ words: '1 question for you', press: questions, side: null });
  });

  it('opens the place of the reason and keeps another action beside the words', () => {
    const attention = actionOf({ key: 'attention:open-question' });
    const resolve = actionOf({ key: 'resolve' });

    expect(cardLineOf({ now: asks, attention, actions: [resolve] })).toMatchObject({
      press: attention,
      side: resolve,
    });
  });

  it('never makes the running line a button', () => {
    const resolve = actionOf({ key: 'resolve' });

    expect(cardLineOf({ now: runs, attention: null, actions: [resolve] })).toMatchObject({
      press: null,
      side: resolve,
    });
  });

  it('writes the first action as the line when nothing happens, yellow only when it waits', () => {
    const mount = actionOf({ key: 'mount:p', tone: 'warning', label: 'Mount ledger-core' });
    const resolve = actionOf({ key: 'resolve', label: 'fix 2 comments' });

    expect(cardLineOf({ now: null, attention: null, actions: [mount, resolve] })).toMatchObject({
      words: 'Mount ledger-core',
      tone: 'warning',
      press: mount,
      side: resolve,
    });
    expect(cardLineOf({ now: null, attention: null, actions: [resolve] })).toMatchObject({
      words: 'Fix 2 comments',
      tone: null,
      side: null,
    });
  });
});
