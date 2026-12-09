import type { ChangelogFix } from '../../parseChangelog';

type Props = {
  readonly fix: ChangelogFix;
};

export const FixRow = ({ fix }: Props) => <p className="text-prose text-foreground">{fix.text}</p>;
