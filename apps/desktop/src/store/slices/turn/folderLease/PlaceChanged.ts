export class PlaceChanged extends Error {
  constructor() {
    super('The folder of this turn changed while it waited.');
    this.name = 'PlaceChanged';
  }
}
