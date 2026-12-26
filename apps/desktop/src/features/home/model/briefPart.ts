import type { Tone } from '@goodboy/ui';

export type HomeDoor = 'waiting' | 'working' | 'ready' | 'done' | 'day' | 'limit';

export type BriefPart =
  | Readonly<{ kind: 'text'; text: string; isStrong?: boolean }>
  | Readonly<{ kind: 'door'; text: string; tone: Tone; door: HomeDoor }>
  | Readonly<{ kind: 'join'; text: string }>
  | Readonly<{ kind: 'notes'; text: string; tone: Tone }>;
