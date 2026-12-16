import type { SessionId } from '@goodboy/types';

export const CONTEXT_SLOT_SECTIONS = ['goal', 'decisions', 'summary'] as const;

export type ContextSlotSection = (typeof CONTEXT_SLOT_SECTIONS)[number];

export type ContextSlotArgs = {
  readonly session: SessionId;
  readonly section: ContextSlotSection;
};
