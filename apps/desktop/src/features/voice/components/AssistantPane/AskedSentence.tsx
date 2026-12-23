type Props = {
  readonly text: string;
};

export const AskedSentence = ({ text }: Props) => (
  <li data-assistant-asked="" className="min-w-0 text-prose text-foreground">
    {text}
  </li>
);
