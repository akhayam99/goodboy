import type { SessionStage } from '@goodboy/types';

type EmptyCopy = {
  readonly title: string;
};

export const EMPTY_COPY: Record<SessionStage, EmptyCopy> = {
  building: { title: 'Nothing open' },
  running: { title: 'Nothing running' },
  attention: { title: 'Nothing needs you' },
  review: { title: 'Nothing in review' },
  done: { title: 'Nothing done yet' },
};
