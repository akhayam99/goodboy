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
  atMs: number;
}>;

type ClaimParams = {
  readonly text: string;
};

type RecoveryParams = {
  readonly text: string;
  readonly atMs: number;
  readonly prevAtMs: number;
  readonly nextAtMs: number;
};

type NodeParams = {
  readonly replies: ReadonlyArray<InsertionReply>;
  readonly leadLines: ReadonlyArray<InsertionLeadLine>;
};

export type TranscriptInsertion = Readonly<{
  key: string;
  beforeMs: number | null;
  keptEchoIds?: ReadonlyArray<string>;
  isAnnouncedIn?: (params: ClaimParams) => boolean;
  claimsReply?: (params: ClaimParams) => boolean;
  claimsLead?: (params: ClaimParams) => boolean;
  claimsRecovery?: (params: RecoveryParams) => boolean;
  node: ReactNode | ((params: NodeParams) => ReactNode);
}>;
