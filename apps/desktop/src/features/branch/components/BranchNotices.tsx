import { useContext } from 'react';
import { Notice } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { ActionConfirmPanel } from '../../actions/components/ActionControls/ActionConfirmPanel';
import { ActionStatusLine } from '../../actions/components/ActionControls/ActionStatusLine';
import { pushFailureOf } from '../../actions/kinds/pushFailureOf';
import { PushFixStatus } from '../../history/pushFix/PushFixStatus';
import { PushFixPageContext } from '../../../shared/hooks/useIsPushFixShown/pushFixPageContext';
import { useIsPushFixShown } from '../../../shared/hooks/useIsPushFixShown';
import { StaleDepsNotice } from '../../../shared/components/StaleDepsNotice';
import { useAppStore } from '../../../store';
import { selectActiveMountId } from '../../../store/slices/project-mounts/selectors';
import type { BranchControls } from '../hooks/useBranchControls';
import { usePushFailureSlots } from '../hooks/usePushFailureSlots';
import { branchShownIdsOf } from '../branchPrimary';
import { BranchSetupOffer } from './BranchHeader/BranchSetupOffer';
import { LeadPushingNotice } from './LeadPushingNotice';

type Props = {
  readonly sessionId: SessionId;
  readonly controls: BranchControls;
  readonly isStepHidden: boolean;
  readonly isSetupOfferShown: boolean;
};

const TOLD_BY_THE_HEAD = ['pullRequest.mergeWhenGreen', 'pullRequest.cancelAutoMerge'];

export const BranchNotices = ({ sessionId, controls, isStepHidden, isSetupOfferShown }: Props) => {
  const isPushNext = !isStepHidden && controls.primary?.actionId === 'diff.push';
  const shownIds = isStepHidden ? [] : branchShownIdsOf(controls);
  const pushFailure = pushFailureOf({ error: controls.diffControls.failure?.error });
  const activeMountId = useAppStore((state) => selectActiveMountId({ state, sessionId }));
  const fixMountId = useContext(PushFixPageContext)?.mountId ?? activeMountId;
  const isFixShown = useIsPushFixShown({ at: 'line' });
  const pushSlots = usePushFailureSlots({ sessionId, controls: controls.diffControls });
  return (
    <>
      {(isPushNext || pushFailure !== null) && activeMountId !== null && (
        <StaleDepsNotice
          sessionId={sessionId}
          mountId={activeMountId}
          {...(pushFailure === null ? {} : { onInstalled: controls.diffControls.retry })}
        />
      )}
      {activeMountId !== null && (
        <LeadPushingNotice sessionId={sessionId} mountId={activeMountId} />
      )}
      {isSetupOfferShown && activeMountId !== null && (
        <BranchSetupOffer sessionId={sessionId} mountId={activeMountId} />
      )}
      {isFixShown && fixMountId !== null && (
        <PushFixStatus sessionId={sessionId} mountId={fixMountId} />
      )}
      {controls.fixError !== null && (
        <Notice
          tone="danger"
          placement="inline"
          role="alert"
          title="Couldn't start the fix"
          body={controls.fixError}
        />
      )}
      <ActionStatusLine
        controls={controls.diffControls}
        shownIds={shownIds}
        showReasons={false}
        {...pushSlots}
      />
      <ActionConfirmPanel controls={controls.diffControls} />
      <ActionStatusLine
        controls={controls.pullRequestControls}
        shownIds={shownIds}
        showReasons={false}
        toldElsewhereIds={TOLD_BY_THE_HEAD}
      />
      <ActionConfirmPanel controls={controls.pullRequestControls} />
      <ActionStatusLine
        controls={controls.sessionControls}
        shownIds={shownIds}
        showReasons={false}
      />
      <ActionConfirmPanel controls={controls.sessionControls} />
    </>
  );
};
