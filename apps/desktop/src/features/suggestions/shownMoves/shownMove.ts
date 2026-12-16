export type ShownMove = {
  readonly id: string;
  readonly title: string;
  readonly run: (() => void) | null;
  readonly blockedReason: string | null;
  readonly notNow: (() => void) | null;
  readonly discuss: (() => void) | null;
};
