export type RepeatPattern =
  | { readonly kind: 'day' | 'weekday' }
  | { readonly kind: 'week'; readonly weekday: number }
  | { readonly kind: 'weeks'; readonly every: number }
  | { readonly kind: 'month'; readonly date: number }
  | { readonly kind: 'year'; readonly month: number; readonly date: number };

export type RepeatRule = RepeatPattern & {
  readonly minutes: number;
};
