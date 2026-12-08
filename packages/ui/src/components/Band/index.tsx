import type { ReactNode } from 'react';
import { cn } from '../../cn';
import { SectionHeader } from '../SectionHeader';
import { BandDepthContext, useBandDepthGuard } from './bandDepth';

export { BandRow, BAND_ROW_CLASS } from './BandRow';
export { BandStack } from './BandStack';
export {
  STRIPED_BLOCK_LIST,
  STRIPED_LIST,
  STRIPED_MIN_ROWS,
  STRIPED_ROW,
  STRIPED_TABLE,
} from './stripedRow';

const INSET_CLASS = {
  rows: 'p-1',
  content: 'gap-tight p-default',
} satisfies Record<string, string>;

const FLAT_CLASS = 'gap-tight';
const CARD_CLASS = 'rounded-lg bg-fill';

export type BandVariant = 'flat' | 'card';

export type BandProps = {
  readonly label?: string;
  readonly icon?: ReactNode;
  readonly hint?: string;
  readonly action?: ReactNode;
  readonly headingSize?: 'eyebrow' | 'page';
  readonly headingLevel?: 2 | 3;
  readonly groupLabel?: string;
  readonly groupMeta?: ReactNode;
  readonly variant?: BandVariant;
  readonly inset?: keyof typeof INSET_CLASS;
  readonly ariaLabel?: string;
  readonly className?: string;
  readonly children: ReactNode;
};

export const Band = ({
  label,
  icon,
  hint,
  action,
  headingSize = 'eyebrow',
  headingLevel,
  groupLabel,
  groupMeta,
  variant = 'flat',
  inset = 'rows',
  ariaLabel,
  className,
  children,
}: BandProps) => {
  useBandDepthGuard();

  const isCard = variant === 'card';

  const band = (
    <div
      data-band=""
      data-variant={variant}
      className={cn(
        'flex flex-col',
        isCard ? [CARD_CLASS, INSET_CLASS[inset]] : FLAT_CLASS,
        label == null && className,
      )}
    >
      {groupLabel != null ? (
        <div
          className={cn('flex items-center justify-between gap-tight', isCard && 'px-2 pb-1 pt-2')}
        >
          <span className="text-meta text-muted-foreground">{groupLabel}</span>
          {groupMeta != null ? (
            <span className="text-meta text-faint-foreground">{groupMeta}</span>
          ) : null}
        </div>
      ) : null}
      <BandDepthContext.Provider value>{children}</BandDepthContext.Provider>
    </div>
  );

  if (label == null) {
    return ariaLabel == null ? band : <section aria-label={ariaLabel}>{band}</section>;
  }

  return (
    <section aria-label={ariaLabel} className={cn('flex flex-col gap-tight', className)}>
      <SectionHeader
        label={label}
        icon={icon}
        size={headingSize}
        headingLevel={headingLevel}
        hint={hint}
        action={action}
      />
      {band}
    </section>
  );
};
