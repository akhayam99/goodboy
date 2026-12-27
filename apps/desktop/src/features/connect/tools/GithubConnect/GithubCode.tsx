type Props = {
  readonly code: string;
};

export const GithubCode = ({ code }: Props) => (
  <span
    role="text"
    aria-label={`Code ${code.replace('-', ' ').split('').join(' ')}`}
    className="font-mono text-title tabular-nums text-foreground"
  >
    {code}
  </span>
);
