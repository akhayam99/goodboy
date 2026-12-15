import { describe, expect, it } from 'vitest';
import { brandId, type AgentId } from '@goodboy/types';
import { linkAgentMentions } from './linkAgentMentions';
import type { MentionCandidate } from './MentionCandidate';

const candidate = (
  id: string,
  kind: MentionCandidate['kind'],
  isRunning = true,
): MentionCandidate => ({ id: brandId<AgentId>({ value: id }), kind, isRunning });

describe('linkAgentMentions', () => {
  it('links the one running implementer, even after an Italian article', () => {
    const text = "ho chiesto all'implementer di raggruppare i commit";

    expect(linkAgentMentions({ text, candidates: [candidate('agent-a', 'implementer')] })).toBe(
      "ho chiesto all'[[agent:agent-a|Implementer]] di raggruppare i commit",
    );
  });

  it('leaves plain text when two agents of the role run', () => {
    const text = 'the implementer is done';
    const candidates = [candidate('agent-a', 'implementer'), candidate('agent-b', 'implementer')];

    expect(linkAgentMentions({ text, candidates })).toBe(text);
  });

  it('prefers the one running agent over finished ones of the same role', () => {
    const candidates = [
      candidate('agent-a', 'reviewer', false),
      candidate('agent-b', 'reviewer', true),
    ];

    expect(linkAgentMentions({ text: 'the reviewer is reading', candidates })).toBe(
      'the [[agent:agent-b|Reviewer]] is reading',
    );
  });

  it('leaves plain text for two finished agents of the role', () => {
    const text = 'the tester passed';
    const candidates = [
      candidate('agent-a', 'tester', false),
      candidate('agent-b', 'tester', false),
    ];

    expect(linkAgentMentions({ text, candidates })).toBe(text);
  });

  it('links only the first mention and skips code, links and plurals', () => {
    const text = 'the implementer, `implementer`, implementers, then the implementer again';

    expect(linkAgentMentions({ text, candidates: [candidate('agent-a', 'implementer')] })).toBe(
      'the [[agent:agent-a|Implementer]], `implementer`, implementers, then the implementer again',
    );
  });

  it('prefers the longer role name and links a docs agent', () => {
    const candidates = [candidate('agent-a', 'pr-reviewer'), candidate('agent-b', 'docs')];

    expect(linkAgentMentions({ text: 'the PR reviewer and the docs agent', candidates })).toBe(
      'the [[agent:agent-a|PR reviewer]] and the [[agent:agent-b|Docs agent]]',
    );
  });
});
