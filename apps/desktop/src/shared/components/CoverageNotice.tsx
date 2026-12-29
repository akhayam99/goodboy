import { Notice } from '@goodboy/ui';

type Props = {
  readonly counts: { readonly total: number; readonly unpriced: number };
};

export const CoverageNotice = ({ counts }: Props) => {
  if (counts.unpriced === 0) {
    return null;
  }

  return (
    <Notice
      tone="warning"
      placement="banner"
      title="Some turns have no price"
      body={`No price for ${counts.unpriced} of ${counts.total} turns, so a limit can't include them`}
    />
  );
};
