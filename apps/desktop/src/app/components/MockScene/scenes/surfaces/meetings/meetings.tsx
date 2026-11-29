import type { ComponentType } from 'react';
import { MeetingsScene } from './MeetingsScene';

export const MEETINGS_SCENES = {
  'meetings-list': () => <MeetingsScene variant="list" />,
  'meeting-notes': () => <MeetingsScene variant="notes" />,
  'meeting-transcript': () => <MeetingsScene variant="transcript" />,
  'meeting-report': () => <MeetingsScene variant="report" />,
  'meeting-ask': () => <MeetingsScene variant="ask" />,
} satisfies Readonly<Record<string, ComponentType>>;
