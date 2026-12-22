export type RecalledDockGrid =
  | { readonly kind: 'shown'; readonly stored: string }
  | { readonly kind: 'imported'; readonly stored: string }
  | { readonly kind: 'none' };
