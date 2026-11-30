import { forwardRef } from 'react';
import type { IconGlyph, IconGlyphProps } from '@goodboy/ui/icons';
import { cn } from '@goodboy/ui';
import { BrandTile } from '../../../../shared/components/BrandTile';
import { useHasUnseenRelease } from '../../../../features/changelog/hooks/useHasUnseenRelease';
import { UnseenReleaseDot } from './UnseenReleaseDot';

const SIGNATURE_PX = 32;

export const RailSignature: IconGlyph = forwardRef<SVGSVGElement, IconGlyphProps>(
  ({ className }, _ref) => {
    const hasUnseenRelease = useHasUnseenRelease();
    return (
      <span data-rail-signature="" className={cn('relative inline-flex', className)}>
        <BrandTile size={SIGNATURE_PX} />
        {hasUnseenRelease ? <UnseenReleaseDot /> : null}
      </span>
    );
  },
);

RailSignature.displayName = 'RailSignature';
