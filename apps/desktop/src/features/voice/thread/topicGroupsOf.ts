import type { VoiceThreadRecord } from '@goodboy/types';
import type { VoiceHistoryEntry } from '../../../store/slices/voice/state';
import { isThreadLive } from './isThreadLive';
import { talkingAboutOf } from './talkingAboutOf';
import { VOICE_THREAD_LIMITS } from './voiceThreadLimits';

type Params = {
  readonly entries: ReadonlyArray<VoiceHistoryEntry>;
  readonly topics: ReadonlyArray<VoiceThreadRecord>;
  readonly live: VoiceThreadRecord | null;
  readonly workspaceId: string | null;
  readonly now: number;
};

export type TopicGroup = {
  readonly key: string;
  readonly label: string | null;
  readonly lastAt: string | null;
  readonly isLive: boolean;
  readonly entries: ReadonlyArray<VoiceHistoryEntry>;
};

type TopicOfParams = {
  readonly entry: VoiceHistoryEntry;
  readonly ordered: ReadonlyArray<VoiceThreadRecord>;
  readonly liveId: string | null;
};

type LabelParams = {
  readonly topic: VoiceThreadRecord;
  readonly entries: ReadonlyArray<VoiceHistoryEntry>;
};

const OUTSIDE = 'outside';

const topicOf = ({ entry, ordered, liveId }: TopicOfParams): string | null => {
  const byTurn = ordered.find((topic) => topic.turns.some((turn) => turn.id === entry.id));
  if (byTurn !== undefined) {
    return byTurn.id;
  }
  const at = Date.parse(entry.createdAt);
  const found = ordered.find((topic, index) => {
    const before = ordered[index - 1];
    const from =
      before === undefined
        ? Date.parse(topic.startedAt) - VOICE_THREAD_LIMITS.staleMs
        : Date.parse(before.lastAt);
    return at > from && at <= Date.parse(topic.lastAt);
  });
  if (found !== undefined) {
    return found.id;
  }
  const newest = ordered.at(-1);
  return newest !== undefined && newest.id === liveId && at > Date.parse(newest.lastAt)
    ? newest.id
    : null;
};

const pastLabelOf = ({ topic, entries }: LabelParams): string | null => {
  const shown = topic.focus.slice(0, VOICE_THREAD_LIMITS.labelsShown).map((ref) => ref.label);
  if (shown.length > 0) {
    const more = topic.focus.length > shown.length ? ' …' : '';
    return `Talked about: ${shown.join(' · ')}${more}`;
  }
  return topic.turns[0]?.said ?? entries.at(-1)?.said ?? null;
};

export const topicGroupsOf = ({
  entries,
  topics,
  live,
  workspaceId,
  now,
}: Params): ReadonlyArray<TopicGroup> => {
  const all = live === null ? topics : [live, ...topics.filter((topic) => topic.id !== live.id)];
  const ordered = [...all].sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  const liveId = live !== null && isThreadLive({ thread: live, workspaceId, now }) ? live.id : null;
  const byTopic = new Map<string, Array<VoiceHistoryEntry>>();
  for (const entry of entries) {
    const key = topicOf({ entry, ordered, liveId }) ?? OUTSIDE;
    byTopic.set(key, [...(byTopic.get(key) ?? []), entry]);
  }
  const grouped = [...ordered].reverse().flatMap((topic): ReadonlyArray<TopicGroup> => {
    const rows = byTopic.get(topic.id) ?? [];
    if (rows.length === 0) {
      return [];
    }
    const talking =
      topic.id === live?.id ? talkingAboutOf({ thread: live, workspaceId, now }) : null;
    return [
      {
        key: topic.id,
        label:
          talking === null ? pastLabelOf({ topic, entries: rows }) : `Talking about: ${talking}`,
        lastAt: topic.lastAt,
        isLive: talking !== null,
        entries: rows,
      },
    ];
  });
  const outside = byTopic.get(OUTSIDE) ?? [];
  return outside.length === 0
    ? grouped
    : [...grouped, { key: OUTSIDE, label: null, lastAt: null, isLive: false, entries: outside }];
};
