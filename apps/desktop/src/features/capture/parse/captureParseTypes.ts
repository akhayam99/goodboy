import type { RepeatPattern } from '../repeat/repeatRule';

export type CaptureKind = 'todo' | 'reminder' | 'note';

export type CaptureToken = {
  readonly text: string;
  readonly key: string;
  readonly start: number;
  readonly end: number;
  readonly hasStop: boolean;
};

export type Span = {
  readonly start: number;
  readonly length: number;
};

export type TextSpan = {
  readonly start: number;
  readonly end: number;
};

export type Clock = {
  readonly hour: number;
  readonly minute: number;
  readonly isAmbiguous: boolean;
};

export type DayPart = 'morning' | 'afternoon' | 'evening';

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
      readonly part: DayPart | null;
    }
  | {
      readonly kind: 'date';
      readonly month: number;
      readonly dayOfMonth: number;
      readonly year: number | null;
      readonly part: DayPart | null;
    };

export type RepeatMention = {
  readonly kind: RepeatPattern['kind'];
  readonly weekday?: number;
  readonly every?: number;
  readonly month?: number;
  readonly date?: number;
  readonly part?: DayPart;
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
  readonly hasDay: boolean;
  readonly isDueMoved: boolean;
  readonly isDueDefaulted: boolean;
  readonly clockAmbiguity: ClockAmbiguity | null;
  readonly spans: ReadonlyArray<TextSpan>;
  readonly repeat: RepeatPattern | null;
  readonly links: CaptureLinks;
};
