import type { SessionId, WorkspaceId } from '@goodboy/types';
import type { SessionPinsState } from './state';

export type { SetFn, GetFn } from '../../slice-types';

type LoadSessionPinsParams = {
  readonly workspaceId: WorkspaceId;
};

export type DragPinTarget =
  { readonly kind: 'place'; readonly beforeId: SessionId | null } | { readonly kind: 'unpin' };

export type DragPinParams = {
  readonly sessionId: SessionId;
  readonly target: DragPinTarget;
};

export type SessionPinsSlice = SessionPinsState & {
  loadSessionPins(params: LoadSessionPinsParams): Promise<void>;
  pinSession(sessionId: SessionId): Promise<void>;
  unpinSession(sessionId: SessionId): Promise<void>;
  dragSessionPin(params: DragPinParams): Promise<void>;
};
