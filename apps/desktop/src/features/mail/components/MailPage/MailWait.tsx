type Props = {
  readonly isBusy: boolean;
  readonly isWaking: boolean;
};

export const MailWait = ({ isBusy, isWaking }: Props) => {
  if (!isBusy && !isWaking) {
    return null;
  }
  return (
    <p role="status" className="text-prose text-muted-foreground">
      {isBusy
        ? 'Mail is busy. The read goes on when Mail answers.'
        : 'Mail is still loading your messages.'}
    </p>
  );
};
