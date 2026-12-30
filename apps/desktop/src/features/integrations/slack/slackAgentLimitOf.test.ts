// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { slackAgentLimitOf } from './slackAgentLimitOf';

const ASKED = { reply: 'ask', react: 'allow' } as const;

describe('what a key keeps agents from', () => {
  it.each([
    [false, false, "This key can only read Slack, so agents can't reply or react."],
    [false, true, "This key can't send messages, so agents can't reply."],
    [true, false, "This key can't add reactions, so agents can't react."],
    [true, true, null],
    [null, null, null],
  ])('with reply %s and react %s', (canReply, canReact, line) => {
    expect(slackAgentLimitOf({ rights: { canReply, canReact }, policy: ASKED })).toBe(line);
  });

  it('says nothing about what is set to Never', () => {
    const rights = { canReply: false, canReact: false };
    expect(slackAgentLimitOf({ rights, policy: { reply: 'never', react: 'never' } })).toBeNull();
  });

  it('says nothing before the rights are read', () => {
    expect(slackAgentLimitOf({ rights: null, policy: ASKED })).toBeNull();
  });
});
