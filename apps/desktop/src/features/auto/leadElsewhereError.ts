const OTHER_WINDOW_MESSAGE = 'Another window runs this conversation. Stop it there.';

export class LeadElsewhereError extends Error {
  constructor() {
    super(OTHER_WINDOW_MESSAGE);
    this.name = 'LeadElsewhereError';
  }
}
