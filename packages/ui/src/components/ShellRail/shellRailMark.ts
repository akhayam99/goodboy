import type { IconGlyph } from '../../icons';

export type ShellRailMark =
  | {
      readonly kind: 'count';
      readonly count: number;
      readonly name: string;
      readonly tone?: 'neutral' | 'warning' | 'danger';
      readonly icon?: IconGlyph;
    }
  | {
      readonly kind: 'dot';
      readonly name: string;
      readonly tone?: 'unread' | 'warning';
    }
  | {
      readonly kind: 'ring';
      readonly percent: number | null;
      readonly name: string;
    };
