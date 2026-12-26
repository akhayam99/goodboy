import type { WorkspaceId } from '@goodboy/types';

export type PresenceState = {
  readonly windowPresence: Readonly<Record<string, WorkspaceId | null>>;
  readonly isPresenceKnown: boolean;
};

export const presenceInitialState: PresenceState = {
  windowPresence: {},
  isPresenceKnown: false,
};
