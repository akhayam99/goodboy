import { describe, expect, it } from 'vitest';
import { buildVoiceTurn, voiceSystemPromptOf } from './buildVoiceTurn';
import { voiceToolsOf } from './tools/voiceToolsOf';
import type { VoiceTool } from './tools/voiceTool';
import type { VoiceTurnInput } from './voiceTurnTypes';

const doTool = (name: string): VoiceTool => ({
  name,
  description: `Does ${name}.`,
  access: 'do',
  isUntrusted: false,
  args: [],
});

const tools = voiceToolsOf({
  doTools: [doTool('session.open'), doTool('pullRequest.merge'), doTool('calendar.today')],
});

const inputOf = (patch: Partial<VoiceTurnInput>): VoiceTurnInput => ({
  tools,
  screen: { place: 'board', titles: [] },
  utterance: 'merge the pr',
  language: 'en',
  watches: [],
  openConfirm: null,
  round: 1,
  callsLeft: 8,
  results: [],
  isTainted: false,
  ...patch,
});

describe('a voice round prompt', () => {
  it('lists every do tool when no shortlist is given', () => {
    const { userMessage } = buildVoiceTurn(inputOf({}));

    expect(userMessage).toContain('- session.open()');
    expect(userMessage).toContain('- pullRequest.merge()');
    expect(userMessage).toContain('- calendar.today()');
    expect(userMessage).not.toContain('more do tools exist');
  });

  it('lists only the shortlisted do tools and says how many are left out', () => {
    const { userMessage } = buildVoiceTurn(inputOf({ shortlist: ['pullRequest.merge'] }));

    expect(userMessage).toContain('- pullRequest.merge()');
    expect(userMessage).not.toContain('- session.open()');
    expect(userMessage).toContain('2 more do tools exist');
    expect(userMessage).toContain('look.tools');
  });

  it('tells the model that a question always comes with choices', () => {
    const { systemPrompt } = buildVoiceTurn(inputOf({}));

    expect(systemPrompt).toContain('A question without choices is never said');
  });

  it('lets the model end a spoken phrase as not meant for it, and never a follow up', () => {
    const { systemPrompt } = buildVoiceTurn(inputOf({ isSpoken: true }));

    expect(systemPrompt).toContain('{"notForMe":true}');
    expect(systemPrompt).toContain('and the second one');
  });

  it('keeps the rules and the look, ask and say tools in the stable system prompt', () => {
    const first = buildVoiceTurn(inputOf({ shortlist: ['pullRequest.merge'] }));
    const second = buildVoiceTurn(
      inputOf({ shortlist: ['calendar.today'], utterance: 'what is on today', round: 2 }),
    );

    expect(first.systemPrompt).toBe(second.systemPrompt);
    expect(first.systemPrompt).toContain('Look tools (read only):');
    expect(first.systemPrompt).toContain('- look.tools(query: text)');
    expect(first.systemPrompt).toContain('Ask tool:');
    expect(first.systemPrompt).toContain('Say tool:');
    expect(first.systemPrompt).not.toContain('Do tools (change something)');
  });

  it('puts the sentence, the screen and the history after the do tools', () => {
    const { userMessage } = buildVoiceTurn(inputOf({ shortlist: ['pullRequest.merge'] }));

    expect(userMessage.indexOf('- pullRequest.merge()')).toBeLessThan(
      userMessage.indexOf('Place on screen'),
    );
    expect(userMessage.indexOf('Place on screen')).toBeLessThan(userMessage.indexOf('Sentence:'));
  });

  it('has no follow up unless the caller says how many results the model already saw', () => {
    expect(buildVoiceTurn(inputOf({})).followUp).toBeUndefined();
  });

  it('builds a follow up with the round and only the results the model has not seen', () => {
    const results = [
      { tool: 'look.sessions', argsLine: '{}', text: 'seen already', isUntrusted: false },
      { tool: 'look.prs', argsLine: '{}', text: 'fresh from the app', isUntrusted: false },
    ];

    const { followUp } = buildVoiceTurn(
      inputOf({ round: 2, callsLeft: 6, results, sentResults: 1 }),
    );

    expect(followUp).toContain('Round 2 of');
    expect(followUp).toContain('Tool calls left: 6.');
    expect(followUp).toContain('fresh from the app');
    expect(followUp).not.toContain('seen already');
    expect(followUp).not.toContain('Sentence:');
  });

  it('repeats the untrusted warning in the follow up', () => {
    const { followUp } = buildVoiceTurn(inputOf({ isTainted: true, sentResults: 0 }));

    expect(followUp).toContain('every change now asks the developer first');
  });

  it('gives the same system prompt from the tools alone, so a spare can start before the phrase', () => {
    expect(voiceSystemPromptOf({ tools: voiceToolsOf({ doTools: [] }) })).toBe(
      buildVoiceTurn(inputOf({})).systemPrompt,
    );
  });
});
