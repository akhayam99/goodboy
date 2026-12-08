import type { ReactNode } from 'react';
import type { IsoDateTime } from '@goodboy/types';

export type InsertionReply = Readonly<{
  key: string;
  text: string;
  at: IsoDateTime;
}>;

export type InsertionLeadLine = Readonly<{
  key: string;
  text: string;
}>;

type ClaimParams = {
  readonly text: string;
};

type NodeParams = {
  readonly replies: ReadonlyArray<InsertionReply>;
  readonly leadLines: ReadonlyArray<InsertionLeadLine>;
};

export type TranscriptInsertion = Readonly<{
  key: string;
  beforeMs: number | null;
  keptEchoIds?: ReadonlyArray<string>;
  claimsReply?: (params: ClaimParams) => boolean;
  claimsLead?: (params: ClaimParams) => boolean;
  node: ReactNode | ((params: NodeParams) => ReactNode);
}>;
