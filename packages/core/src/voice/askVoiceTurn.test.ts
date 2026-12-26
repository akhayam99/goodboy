import { describe, expect, it } from 'vitest';
import { askVoiceTurn } from './askVoiceTurn';
import { voiceToolsOf } from './tools/voiceToolsOf';

const NOT_FOR_ME = '{"notForMe":true}';
const BROKEN = 'hello there';
const HELLO = '{"calls":[{"tool":"say","args":{"text":"Doing well, thanks."}}]}';

type AskParams = {
  readonly replies: ReadonlyArray<string>;
  readonly isOpenMic: boolean;
};

const ask = async ({ replies, isOpenMic }: AskParams) => {
  const asked: string[] = [];
  const answer = await askVoiceTurn({
    input: {
      tools: voiceToolsOf({ doTools: [] }),
      screen: { place: 'board', titles: [] },
      utterance: 'how are you',
      language: 'en',
      watches: [],
      openConfirm: null,
      round: 1,
      callsLeft: 8,
      results: [],
      isTainted: false,
      isSpoken: true,
      isOpenMic,
    },
    complete: async ({ prompt }) => {
      asked.push(prompt.userMessage);
      return replies[asked.length - 1] ?? NOT_FOR_ME;
    },
    doOffset: 0,
  });
  return { answer, asked };
};

describe('askVoiceTurn', () => {
  it('asks again when the model drops words the person meant for it', async () => {
    const { answer, asked } = await ask({
      replies: [NOT_FOR_ME, BROKEN, HELLO],
      isOpenMic: false,
    });

    expect(answer).toMatchObject({ kind: 'say', text: 'Doing well, thanks.' });
    expect(asked[1]).toContain('the sentence is for you');
    expect(asked).toHaveLength(3);
  });

  it('lets the model drop what the open microphone heard', async () => {
    const { answer, asked } = await ask({ replies: [NOT_FOR_ME], isOpenMic: true });

    expect(answer).toEqual({ kind: 'notForMe' });
    expect(asked).toHaveLength(1);
  });

  it('stops asking after three answers', async () => {
    const { asked } = await ask({ replies: [], isOpenMic: false });

    expect(asked).toHaveLength(3);
  });
});
