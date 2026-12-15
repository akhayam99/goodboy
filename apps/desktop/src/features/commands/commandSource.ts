export type ActionTraits = {
  readonly group: string;
  readonly hasConfirm: boolean;
  readonly isUndoable: boolean;
};

export type CommandSource =
  | { readonly kind: 'action'; readonly actionId: string; readonly traits: ActionTraits }
  | { readonly kind: 'destination' }
  | { readonly kind: 'store' };
