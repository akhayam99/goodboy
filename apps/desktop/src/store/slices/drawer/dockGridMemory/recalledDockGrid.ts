export type RecalledDockGrid =
  | { readonly kind: 'shown'; readonly stored: string }
  | { readonly kind: 'outdated' }
  | { readonly kind: 'none' };
