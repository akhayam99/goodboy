import type { ReactNode } from 'react';

export type ConversationDecision = Readonly<{
  id: string;
  askedAtMs: number | null;
  beforeMs?: number | null;
  isBlocking: boolean;
  isSending?: boolean;
  node: ReactNode;
}>;
