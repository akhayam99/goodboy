import type { StudioPlace } from '../../store';

export type PlaceStudioKind = Extract<
  StudioPlace,
  { readonly kind: 'inbox' | 'chat' | 'mail' | 'team' | 'calendar' }
>;
