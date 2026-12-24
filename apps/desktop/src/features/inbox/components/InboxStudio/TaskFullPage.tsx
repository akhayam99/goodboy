import { useState, type ReactNode } from 'react';
import { PageColumn, PageHead, PageHeadSlotContext, PANE_RHYTHM, cn } from '@goodboy/ui';
import { useStudioBack } from '../../../../shared/hooks/useStudioBack';
import { NAMES } from '../../../../shared/utils/names';

type Props = {
  readonly onBack: () => void;
  readonly children: ReactNode;
};

export const TaskFullPage = ({ onBack, children }: Props) => {
  const back = useStudioBack({ word: NAMES.tasks, onBack });
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <PageColumn className={cn('shrink-0', PANE_RHYTHM.head.inset)}>
        <PageHead back={back}>
          <div ref={setSlot} className="flex min-w-0 flex-1 flex-col" />
        </PageHead>
      </PageColumn>
      <PageColumn className="flex min-h-0 flex-1 flex-col px-0 @max-[720px]:px-0">
        <PageHeadSlotContext.Provider value={slot}>{children}</PageHeadSlotContext.Provider>
      </PageColumn>
    </div>
  );
};
