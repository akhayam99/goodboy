type Props = {
  readonly label: string;
  readonly time: string;
  readonly isLive: boolean;
};

export const EarlierTopic = ({ label, time, isLive }: Props) => (
  <li
    data-voice-topic-divider={isLive ? 'live' : 'past'}
    className="flex min-h-8 min-w-0 items-end gap-tight"
  >
    {time === '' ? null : (
      <span className="shrink-0 text-meta tabular-nums text-faint-foreground">{time}</span>
    )}
    <span className="min-w-0 truncate text-meta text-muted-foreground">{label}</span>
  </li>
);
