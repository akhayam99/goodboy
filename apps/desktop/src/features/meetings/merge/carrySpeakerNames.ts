import { clearMeetingSpeaker, listMeetingSpeakers, nameMeetingSpeaker } from '@goodboy/db/meetings';
import {
  brandId,
  type MeetingCaptureMove,
  type MeetingId,
  type MeetingSpeaker,
  type MeetingSpeakerId,
} from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';

type Params = {
  readonly receipt: MeetingCaptureMove;
  readonly sourceSpeakers: ReadonlyArray<MeetingSpeaker>;
  readonly now: number;
};

export const carrySpeakerNames = async ({
  receipt,
  sourceSpeakers,
  now,
}: Params): Promise<ReadonlyArray<string>> => {
  const targetId = brandId<MeetingId>({ value: receipt.toMeetingId });
  const taken = new Set(
    (await listMeetingSpeakers({ db: tauriDatabase, meetingId: targetId })).map(
      (speaker) => speaker.speakerKey,
    ),
  );
  const nameOf = new Map(sourceSpeakers.map((speaker) => [speaker.speakerKey, speaker.name]));
  const wanted = [
    ...receipt.remapped.map((pair) => ({ from: pair.fromKey, to: pair.toKey })),
    ...receipt.keptKeys.map((key) => ({ from: key, to: key })),
  ].filter((pair) => nameOf.has(pair.from) && !taken.has(pair.to));
  const added: string[] = [];
  try {
    for (const pair of wanted) {
      await nameMeetingSpeaker({
        db: tauriDatabase,
        speaker: {
          id: brandId<MeetingSpeakerId>({ value: crypto.randomUUID() }),
          meetingId: targetId,
          speakerKey: pair.to,
          name: nameOf.get(pair.from) ?? '',
          createdAt: now,
          updatedAt: now,
        },
      });
      added.push(pair.to);
    }
  } catch (error) {
    for (const speakerKey of added) {
      await clearMeetingSpeaker({ db: tauriDatabase, meetingId: targetId, speakerKey });
    }
    throw error;
  }
  return added;
};
