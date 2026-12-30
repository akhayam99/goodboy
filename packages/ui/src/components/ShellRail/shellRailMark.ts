export type ShellRailMark =
  | {
      readonly kind: 'count';
      readonly count: number;
      readonly name: string;
      readonly tone?: 'neutral' | 'warning' | 'danger';
      readonly isUnread?: boolean;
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
