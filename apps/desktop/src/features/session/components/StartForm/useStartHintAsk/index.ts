import { useMemo, useState } from 'react';
import type { MenuEntry } from '@goodboy/ui';
import { Lightbulb } from '@goodboy/ui/icons';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { guidanceShownOf } from '../../../startRun/guidanceShownOf';
import { workspaceInstructionsOf } from '../../../../../shared/utils/workspaceInstructionsOf';
import { START_KIND_COPY } from '../../../startKind/startKindCopy';
import type { StartWorkflowOffer } from '../useStartWorkflowOffer';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly picked: string | null;
  readonly offer: StartWorkflowOffer;
};

type StartHintAsk = {
  readonly isShown: boolean;
  readonly offer: StartWorkflowOffer;
};

export const useStartHintAsk = ({ workspaceId, picked, offer }: Params): StartHintAsk => {
  const [isAsked, setIsAsked] = useState(false);
  const workspaceText = useAppStore((state) => workspaceInstructionsOf({ state, workspaceId }));
  const isShown =
    isAsked ||
    picked !== null ||
    guidanceShownOf({ picked, workspace: workspaceText }).trim() !== '';
  const plus = offer.plus;
  const shownOffer = useMemo((): StartWorkflowOffer => {
    if (isShown) {
      return offer;
    }
    const ask: MenuEntry = {
      kind: 'item',
      key: 'add-hint',
      label: START_KIND_COPY.guidance.add,
      icon: Lightbulb,
      onSelect: () => setIsAsked(true),
    };
    return { ...offer, plus: [...(plus ?? []), ask] };
  }, [isShown, offer, plus]);
  return { isShown, offer: shownOffer };
};
