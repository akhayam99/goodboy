export type CaptureKind = 'todo' | 'reminder' | 'note';

export type CaptureToken = {
  readonly text: string;
  readonly key: string;
};

export type Span = {
  readonly start: number;
  readonly length: number;
};

export type Clock = {
  readonly hour: number;
  readonly minute: number;
  readonly isAmbiguous: boolean;
};

export type DayPart = 'morning' | 'evening';

export type DayMatch =
  | {
      readonly kind: 'offset';
      readonly days: number;
      readonly part: DayPart | null;
    }
  | {
      readonly kind: 'weekday';
      readonly weekday: number;
      readonly isNext: boolean;
    }
  | {
      readonly kind: 'date';
      readonly month: number;
      readonly dayOfMonth: number;
      readonly year: number | null;
    };

export type RelativeUnit = 'minutes' | 'hours' | 'days';

export type Relative = {
  readonly amount: number;
  readonly unit: RelativeUnit;
};

export type Matched<Value> = {
  readonly length: number;
  readonly value: Value;
};

export type ClockAmbiguity = {
  readonly morningAt: number;
  readonly eveningAt: number;
};

export type DueResult = {
  readonly dueAt: number;
  readonly isMoved: boolean;
  readonly ambiguity: ClockAmbiguity | null;
};

export type CaptureLinks = {
  readonly meeting: string | null;
  readonly repo: string | null;
};

export type ParsedCapture = {
  readonly kind: CaptureKind;
  readonly text: string;
  readonly fullText: string;
  readonly dueAt: number | null;
  readonly isDueMoved: boolean;
  readonly isDueDefaulted: boolean;
  readonly clockAmbiguity: ClockAmbiguity | null;
  readonly struck: ReadonlyArray<string>;
  readonly links: CaptureLinks;
};
