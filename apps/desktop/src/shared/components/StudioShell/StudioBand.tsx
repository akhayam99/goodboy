import type { ReactNode } from 'react';
import { PANE_RHYTHM, PageColumn, cn, type PageColumnWidth } from '@goodboy/ui';
import { StudioBackButton } from './StudioBackButton';

type Props = {
  readonly label: string;
  readonly width?: PageColumnWidth;
  readonly isClosable?: boolean;
  readonly accessory?: ReactNode;
  readonly onClose: () => void;
};

export const StudioBand = ({
  label,
  width = 'column',
  isClosable = true,
  accessory,
  onClose,
}: Props) => (
  <header aria-label={label} data-studio-band="" className={cn('shrink-0', PANE_RHYTHM.firstRow)}>
    <PageColumn width={width} className="flex h-full items-center gap-tight">
      {isClosable ? <StudioBackButton onBack={onClose} /> : null}
      <span className="min-w-0 flex-1" />
      {accessory}
    </PageColumn>
  </header>
);
