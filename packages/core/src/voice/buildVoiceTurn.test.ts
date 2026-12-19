import { describe, expect, it } from 'vitest';
import { buildVoiceTurn } from './buildVoiceTurn';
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
});
