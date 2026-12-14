import type { FigmaReadFailure } from '../../session/figmaLink/figmaReadFailure';

export type FigmaFrameReading =
  | {
      readonly kind: 'read';
      readonly text: string;
      readonly isCut: boolean;
      readonly imageBase64: string | null;
    }
  | { readonly kind: 'failed'; readonly reason: FigmaReadFailure }
  | { readonly kind: 'stale' };

export type FigmaPageState = 'login' | 'no_access' | 'loading' | 'ready';
