const FOLDER_GONE = 'The folder this turn used moved or is gone. Retry sends it again.';

type Params = {
  readonly message: string;
  readonly advice?: string;
};

export class TurnTargetGone extends Error {
  readonly advice: string;

  constructor({ message, advice = FOLDER_GONE }: Params) {
    super(message);
    this.name = 'TurnTargetGone';
    this.advice = advice;
  }
}
