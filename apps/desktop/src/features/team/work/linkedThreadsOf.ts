import type { HandleTable } from '@goodboy/core/voice';
import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { teamThreadKeyOf } from '../../../store/slices/team/teamThreadKeyOf';
import type { ResolvedValue } from '../../commands/resolvedArgs';
import { THREAD_ARG_KIND } from '../../voice/tools/look/untrusted/threads/threadArgKind';
import type { TeamThreadMessage } from '../rows/teamRowTypes';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
  readonly messages: ReadonlyArray<TeamThreadMessage>;
  readonly handles: HandleTable<ResolvedValue>;
};

export type LinkedThread = {
  readonly id: string;
  readonly link: string;
};

const LINK =
  /https:\/\/[a-z0-9.-]{1,80}\.slack\.com\/archives\/([CGD][A-Z0-9]{1,20})\/p(\d{10})(\d{6})(?:\?([^\s<>|]{0,200}))?/g;
const ROOT = /(?:^|[&;])thread_ts=(\d{10}\.\d{6})/;
const MAX_LINKED = 6;

export const linkedThreadsOf = ({
  workspaceId,
  thread,
  messages,
  handles,
}: Params): ReadonlyArray<LinkedThread> => {
  const linked = new Map<string, string>();
  messages.forEach(({ text }) => {
    for (const [, channelId = '', seconds = '', part = '', asked = ''] of text.matchAll(LINK)) {
      const threadTs = ROOT.exec(asked)?.[1] ?? `${seconds}.${part}`;
      const isHere = channelId === thread.channelId && threadTs === thread.threadTs;
      if (!isHere && linked.size < MAX_LINKED) {
        const value = teamThreadKeyOf({ workspaceId, channelId, threadTs });
        linked.set(
          handles.handleOf({ kind: THREAD_ARG_KIND, value }),
          `${channelId}/p${seconds}${part}`,
        );
      }
    }
  });
  return [...linked].map(([id, link]) => ({ id, link }));
};
