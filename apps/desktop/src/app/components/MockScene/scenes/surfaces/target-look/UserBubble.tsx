type Props = {
  readonly text: string;
};

export const UserBubble = ({ text }: Props) => (
  <div className="flex justify-end">
    <p className="rounded-lg bg-muted px-3 py-1 text-body text-foreground">{text}</p>
  </div>
);
