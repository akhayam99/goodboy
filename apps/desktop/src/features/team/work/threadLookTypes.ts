import type { HandleTable } from '@goodboy/core/voice';
import type { MeetingId, WorkspaceId } from '@goodboy/types';
import type { ResolvedValue } from '../../commands/resolvedArgs';

export type LookPlace =
  | { readonly kind: 'thread'; readonly channelId: string; readonly threadTs: string }
  | { readonly kind: 'task'; readonly recordKey: string; readonly url: string }
  | { readonly kind: 'meeting'; readonly meetingId: MeetingId };

export type LookSource = {
  readonly key: string;
  readonly label: string;
  readonly read: 'whole' | 'part' | 'none';
  readonly place: LookPlace | null;
  readonly replaces: ReadonlyArray<string>;
};

type WordsNeed<From extends string> = { readonly from: From; readonly words: string };

type OneNeed<From extends string> = { readonly from: From; readonly id: string };

export type LookNeed =
  | WordsNeed<'channel'>
  | WordsNeed<'threads'>
  | WordsNeed<'tasks'>
  | WordsNeed<'meetings'>
  | OneNeed<'thread'>
  | OneNeed<'task'>
  | OneNeed<'report'>
  | (OneNeed<'said'> & { readonly words: string })
  | { readonly from: 'code'; readonly account: string | null };

export type LookResult = {
  readonly source: string;
  readonly text: string;
  readonly note: string | null;
  readonly sources: ReadonlyArray<LookSource>;
  readonly isMeeting: boolean;
};

export type LookOffer = {
  readonly channelName: string | null;
  readonly hasThreads: boolean;
  readonly trackers: ReadonlyArray<string>;
  readonly hasMeetings: boolean;
  readonly projects: ReadonlyArray<string>;
};

export type LookContext = {
  readonly workspaceId: WorkspaceId;
  readonly channelId: string;
  readonly handles: HandleTable<ResolvedValue>;
  readonly labels: Map<string, string>;
  readonly isClosed: boolean;
};
