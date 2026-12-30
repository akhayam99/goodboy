export type TokenWords = {
  readonly label: string;
  readonly noun: 'token' | 'key';
  readonly place: string;
  readonly getTitle: string;
  readonly getHelp: string;
  readonly gotTitle: string;
  readonly openLabel: string;
  readonly weakTitle: string;
  readonly weakHelp: string;
  readonly weakOpenLabel: string;
  readonly deniedHelp: string;
  readonly cantReadHelp?: string;
  readonly proofTitle?: string;
  readonly notFoundHelp: string;
  readonly emptyHelp?: string;
  readonly chooseTitle: string;
  readonly chooseHelp: string | null;
};
