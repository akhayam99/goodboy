export type TourAgent = {
  readonly kind: 'planner' | 'implementer' | 'reviewer';
  readonly role: string;
  readonly model: string;
  readonly note: string;
};
