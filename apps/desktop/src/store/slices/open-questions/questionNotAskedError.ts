export class QuestionNotAskedError extends Error {
  constructor() {
    super('This question no longer waits for an answer.');
    this.name = 'QuestionNotAskedError';
  }
}
