import type { SessionId } from '@goodboy/types';
import type { FigmaReadFailure } from '../../../features/session/figmaLink/figmaReadFailure';

export type FigmaRead =
  | { readonly phase: 'reading'; readonly url: string }
  | { readonly phase: 'ready'; readonly url: string }
  | { readonly phase: 'blocked'; readonly url: string; readonly reason: FigmaReadFailure };

export type FigmaReadsState = {
  readonly figmaReads: Readonly<Record<SessionId, FigmaRead>>;
};

export const figmaReadsInitialState: FigmaReadsState = {
  figmaReads: {},
};
