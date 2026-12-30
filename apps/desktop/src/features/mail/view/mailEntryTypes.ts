import type { MailMessage } from '@goodboy/types';
import type { MailFact, MailImitation, MailPileName, MailViewRow } from './mailViewTypes';

export type MailGlyph =
  'person' | 'company' | 'github' | 'gitlab' | 'calendar' | 'lock' | 'warning';

export type MailFace = {
  readonly glyph: MailGlyph;
  readonly name: string;
  readonly message: MailMessage | null;
};

export type MailEntry = {
  readonly key: string;
  readonly hash: string;
  readonly row: MailViewRow;
  readonly face: MailFace;
  readonly title: string;
  readonly subject: string;
  readonly line: string;
  readonly age: string;
  readonly ago: string;
  readonly due: string | null;
  readonly action: string | null;
  readonly fact: MailFact | null;
  readonly imitation: MailImitation | null;
  readonly isLocked: boolean;
};

export type MailGroupKey = 'you' | 'know' | 'warnings' | MailPileName;

export type MailBoardPile = {
  readonly name: MailPileName;
  readonly label: string;
  readonly note: string;
  readonly count: number;
  readonly faces: ReadonlyArray<MailFace>;
  readonly entries: ReadonlyArray<MailEntry>;
};

export type MailOpenPile = {
  readonly name: MailPileName;
  readonly isWhole: boolean;
};

export type MailBoard = {
  readonly you: ReadonlyArray<MailEntry>;
  readonly know: ReadonlyArray<MailEntry>;
  readonly warnings: ReadonlyArray<MailEntry>;
  readonly piles: ReadonlyArray<MailBoardPile>;
  readonly awayCount: number;
  readonly hiddenPiles: ReadonlyArray<MailBoardPile>;
  readonly hiddenSenders: ReadonlyArray<string>;
};
