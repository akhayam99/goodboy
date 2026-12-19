type Props = {
  readonly count: number;
};

export const MoreWaiting = ({ count }: Props) =>
  count === 0 ? null : (
    <p data-voice-more-waiting="" className="text-meta text-faint-foreground">
      {count} more waiting
    </p>
  );
