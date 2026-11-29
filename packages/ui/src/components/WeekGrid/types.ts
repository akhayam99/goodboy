export type WeekGridBlock = {
  readonly key: string;
  readonly title: string;
  readonly startMinute: number;
  readonly endMinute: number;
  readonly timeLabel: string;
  readonly color: string;
  readonly isQuiet?: boolean;
  readonly isPast?: boolean;
  readonly ariaLabel: string;
};

export type WeekGridAllDay = {
  readonly key: string;
  readonly title: string;
  readonly color: string;
  readonly isQuiet?: boolean;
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
};

export type WeekGridMoreParams = {
  readonly dayKey: string;
  readonly keys: ReadonlyArray<string>;
  readonly anchor: HTMLElement;
};

export type WeekGridSelectParams = {
  readonly key: string;
  readonly anchor: HTMLElement;
};

export type WeekGridMarksParams = {
  readonly blockKey: string;
};
