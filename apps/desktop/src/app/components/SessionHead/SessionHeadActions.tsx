import type { Session } from '@goodboy/types';
import { OverviewHeaderActions } from '../../../features/session/components/SessionOverviewPane/OverviewHeaderActions';
import { SessionHeaderActions } from '../SessionActions/SessionHeaderActions';
import { SessionCloseButton } from './SessionCloseButton';
import { StageRestoreButton } from '../StageRestoreButton';

type Props = {
  readonly session: Session;
};

export const SessionHeadActions = ({ session }: Props) => (
  <>
    <OverviewHeaderActions session={session} />
    <SessionHeaderActions session={session} />
    <StageRestoreButton viewId={session.id} />
    <SessionCloseButton sessionId={session.id} />
  </>
);
