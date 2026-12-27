export type WeekGridPhase = 'past' | 'live' | 'soon' | 'future';

export type WeekGridReply = 'accepted' | 'maybe' | 'waiting' | 'declined' | 'cancelled';

export type WeekGridBlock = {
  readonly key: string;
  readonly title: string;
  readonly startMinute: number;
  readonly endMinute: number;
  readonly timeLabel: string;
  readonly color: string;
  readonly isQuiet?: boolean;
  readonly isBand?: boolean;
  readonly isListened?: boolean;
  readonly phase?: WeekGridPhase;
  readonly reply?: WeekGridReply;
  readonly stateLabel?: string | null;
  readonly rangeLabel?: string;
  readonly hasCallLink?: boolean;
  readonly isJoinable?: boolean;
  readonly ariaLabel: string;
};

export type WeekGridAllDay = {
  readonly key: string;
  readonly title: string;
  readonly color: string;
  readonly isQuiet?: boolean;
  readonly isStruck?: boolean;
  readonly ariaLabel: string;
};

export type WeekGridLine = {
  readonly key: string;
  readonly title: string;
  readonly minute: number;
  readonly isRepeated?: boolean;
  readonly tooltip: string;
  readonly ariaLabel: string;
};

export type WeekGridDay = {
  readonly key: string;
  readonly label: string;
  readonly weekday: string;
  readonly date: string;
  readonly isToday: boolean;
  readonly isWeekend: boolean;
  readonly allDay?: ReadonlyArray<WeekGridAllDay>;
  readonly blocks: ReadonlyArray<WeekGridBlock>;
  readonly lines?: ReadonlyArray<WeekGridLine>;
};

export type WeekGridMoreRenderParams = {
  readonly dayKey: string;
  readonly keys: ReadonlyArray<string>;
  readonly close: () => void;
};

export type WeekGridSelectParams = {
  readonly key: string;
  readonly anchor: HTMLElement;
};

export type WeekGridMarksParams = {
  readonly blockKey: string;
};

export type WeekGridLineParams = {
  readonly key: string;
};

export type WeekGridJoinParams = {
  readonly key: string;
};
