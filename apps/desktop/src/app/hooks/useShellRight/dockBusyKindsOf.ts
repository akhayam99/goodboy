type Params = {
  readonly hasTerminalActivity: boolean;
  readonly hasAttention: boolean;
  readonly isAskStreaming: boolean;
};

export const dockBusyKindsOf = ({
  hasTerminalActivity,
  hasAttention,
  isAskStreaming,
}: Params): ReadonlyArray<string> => [
  ...(hasTerminalActivity ? ['terminal'] : []),
  ...(hasAttention ? ['monitoring'] : []),
  ...(isAskStreaming ? ['ask'] : []),
];
