type DelegateReplyParams = {
  readonly children: ReadonlyArray<Readonly<Record<string, unknown>>>;
};

export const leadEvalDelegateReplyOf = ({ children }: DelegateReplyParams): string =>
  `<<auto>>${JSON.stringify({ action: 'delegate', requestId: 'r1', children })}<</auto>>`;
