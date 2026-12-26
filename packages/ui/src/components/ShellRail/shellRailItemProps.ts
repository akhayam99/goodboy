import type { ReactNode } from 'react';
import type { IconGlyph } from '../../icons';
import type { Tone } from '../../tint';
import type { ShellRailMark } from './shellRailMark';

export type ShellRailItemProps = {
  readonly id: string;
  readonly icon: IconGlyph;
  readonly leading?: ReactNode;
  readonly label: string;
  readonly word?: string;
  readonly mark?: ShellRailMark | null;
  readonly tone?: Tone;
  readonly shortcut?: string;
  readonly tooltip?: string;
  readonly isExpanded?: boolean;
  readonly hasPopup?: 'dialog' | 'menu';
  readonly isBusy?: boolean;
  readonly isCurrent?: boolean;
  readonly isStandIn?: boolean;
  readonly canReselect?: boolean;
  readonly isPressed?: boolean;
  readonly isQuiet?: boolean;
  readonly isOutlined?: boolean;
  readonly tint?: Tone;
  readonly isEdged?: boolean;
  readonly isBreathing?: boolean;
  readonly onSelect: () => void;
};
