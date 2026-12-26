export class AccountChangedError extends Error {
  constructor() {
    super('This account changed in the meantime.');
    this.name = 'AccountChangedError';
  }
}
