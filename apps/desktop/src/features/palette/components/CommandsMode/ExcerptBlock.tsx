type Props = {
  readonly text: string;
};

export const ExcerptBlock = ({ text }: Props) => (
  <div className="flex gap-default rounded-md bg-fill p-default">
    <span aria-hidden className="w-0.5 shrink-0 self-stretch rounded-full bg-info" />
    <p className="line-clamp-6 text-meta text-foreground">{text}</p>
  </div>
);
