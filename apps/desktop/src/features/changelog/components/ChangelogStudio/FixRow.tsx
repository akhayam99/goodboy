import { InlineMarkdown } from '@goodboy/ui';
import type { ChangelogFix } from '../../parseChangelog';

type Props = {
  readonly fix: ChangelogFix;
};

export const FixRow = ({ fix }: Props) => (
  <p className="text-prose text-foreground">
    <InlineMarkdown text={fix.text} />
  </p>
);
