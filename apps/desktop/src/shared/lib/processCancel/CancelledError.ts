export class CancelledError extends Error {
  constructor() {
    super('Stopped before it finished.');
    this.name = 'CancelledError';
  }
}
