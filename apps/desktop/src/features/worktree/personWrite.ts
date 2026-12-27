export type PersonWrite<T> =
  | { readonly kind: 'done'; readonly outcome: T }
  | { readonly kind: 'busy'; readonly holder: string | null };
