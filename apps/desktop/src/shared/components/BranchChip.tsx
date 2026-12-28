import { Check, GitBranch, X } from '@goodboy/ui/icons';
import { Chip, ICON_SIZE, useCopyLink } from '@goodboy/ui';
import { MiddleText } from './MiddleText';

type Props = {
  readonly branch: string;
};

const BRANCH_TAIL = /.{1,12}$/u;

export const BranchChip = ({ branch }: Props) => {
  const { copiedKey, failedKey, copy } = useCopyLink();
  const isCopied = copiedKey !== null;
  const isFailed = failedKey !== null;
  const Glyph = isFailed ? X : isCopied ? Check : GitBranch;
  return (
    <Chip
      as="button"
      kind="reference"
      tone={isFailed ? 'danger' : isCopied ? 'success' : 'neutral'}
      emphasis="subtle"
      bordered={false}
      className="min-w-0 max-w-full shrink font-normal"
      testId="branch-chip"
      ariaLabel={`Copy branch name ${branch}`}
      title={isFailed ? 'Copy failed' : isCopied ? 'Copied' : branch}
      onClick={() => void copy({ text: branch })}
      icon={<Glyph size={ICON_SIZE.row} aria-hidden className="shrink-0" />}
      label={
        <>
          <span className="flex min-w-0 text-code">
            <MiddleText value={branch} tail={BRANCH_TAIL} />
          </span>
          <span role="status" className="sr-only">
            {isFailed ? 'Copy failed' : isCopied ? 'Copied' : ''}
          </span>
        </>
      }
    />
  );
};
