import { useContext } from 'react';
import { createPortal } from 'react-dom';
import { PageHead, type PageBack } from '../PageHead';
import { PaneTitleRow, type PaneTitleRowProps } from './PaneTitleRow';
import { PageHeadSlotContext } from './pageHeadSlotContext';

type Props = PaneTitleRowProps & {
  readonly back?: PageBack | undefined;
};

export const PageTitle = ({ back, ...row }: Props) => {
  const slot = useContext(PageHeadSlotContext);
  const title = <PaneTitleRow {...row} />;
  if (slot !== null) {
    return createPortal(title, slot);
  }
  if (back === undefined) {
    return title;
  }
  return (
    <PageHead back={back}>
      <div className="flex min-w-0 flex-1 flex-col">{title}</div>
    </PageHead>
  );
};
