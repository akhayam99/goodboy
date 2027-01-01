import type { SessionId } from '@goodboy/types';

export type ReadTaskPlacesParams = Readonly<{
  sessionId: SessionId;
  text: string;
}>;

export type TaskPlaces = Readonly<{
  namedPlaceIds: ReadonlyArray<string>;
  isRepositoryNamed: boolean;
  hasRepositories: boolean;
}>;

export type PlaceChange = Readonly<{
  path: string;
  change: 'added' | 'modified' | 'deleted';
  runId?: string;
  added?: number;
  removed?: number;
}>;

export type ReadSessionChangesParams = Readonly<{
  sessionId: SessionId;
  placeId: string;
}>;

export type ReadRunChangesParams = ReadSessionChangesParams &
  Readonly<{
    runIds: ReadonlyArray<string>;
  }>;

export type SessionChanges =
  Readonly<{ kind: 'read'; files: ReadonlyArray<PlaceChange> }> | Readonly<{ kind: 'unread' }>;

export type RunChanges =
  | Readonly<{
      kind: 'saved';
      files: ReadonlyArray<PlaceChange>;
      patch: string | null;
    }>
  | Readonly<{ kind: 'unsaved' }>;

export type PlacePorts = Readonly<{
  readTaskPlaces: (params: ReadTaskPlacesParams) => TaskPlaces;
  readRunChanges: (params: ReadRunChangesParams) => Promise<RunChanges>;
  readSessionChanges: (params: ReadSessionChangesParams) => Promise<SessionChanges>;
}>;
