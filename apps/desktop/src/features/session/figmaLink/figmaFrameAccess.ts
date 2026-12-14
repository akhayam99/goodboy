import type { FigmaReadFailure } from './figmaReadFailure';

export type FigmaFrameAccess =
  | { readonly kind: 'tools' }
  | {
      readonly kind: 'goodboy';
      readonly imagePath: string | null;
      readonly textPath: string | null;
    }
  | { readonly kind: 'blocked'; readonly reason: FigmaReadFailure };
