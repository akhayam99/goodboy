// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { chatRoomOf } from './chatRoomOf';

describe('chatRoomOf', () => {
  it('counts to the point where the provider shortens the chat, not to the window of the model', () => {
    expect(chatRoomOf({ model: 'claude-sonnet-5-6' })).toBe(400_000);
    expect(chatRoomOf({ model: 'claude-opus-4-7' })).toBe(400_000);
    expect(chatRoomOf({ model: 'claude-haiku-5-5' })).toBe(400_000);
  });

  it('is the window of the model where nothing shortens the chat before', () => {
    expect(chatRoomOf({ model: 'claude-opus-4-6' })).toBe(1_000_000);
    expect(chatRoomOf({ model: 'claude-haiku-4-5' })).toBe(200_000);
    expect(chatRoomOf({ model: 'gpt-5.6-sol' })).toBe(272_000);
    expect(chatRoomOf({ model: 'gpt-5.5' })).toBe(400_000);
  });

  it('is the window of the model for a chat the provider let grow past that point', () => {
    expect(chatRoomOf({ model: 'claude-sonnet-5-6', tokens: 500_000 })).toBe(1_000_000);
    expect(chatRoomOf({ model: 'claude-sonnet-5-6', tokens: 390_000 })).toBe(400_000);
  });

  it('is unknown for a model the catalog does not hold', () => {
    expect(chatRoomOf({ model: 'some-custom-model' })).toBeNull();
  });
});
