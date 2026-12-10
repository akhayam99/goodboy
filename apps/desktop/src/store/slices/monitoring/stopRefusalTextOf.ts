type Params = {
  readonly reason: string | null;
};

export const stopRefusalTextOf = ({ reason }: Params): string => {
  switch (reason) {
    case 'process-replaced':
      return 'That process ended and its number now belongs to another one, so nothing was stopped. Refresh the list.';
    case 'birth-unknown':
      return 'This process cannot be confirmed as the one you chose, so nothing was stopped. Refresh the list.';
    case null:
      return 'Goodboy refused to stop it.';
    default:
      return reason;
  }
};
