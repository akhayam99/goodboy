import type { Session } from '@goodboy/types';
import { OverviewHeaderActions } from '../../../features/session/components/SessionOverviewPane/OverviewHeaderActions';
import { SessionHeaderActions } from '../SessionActions/SessionHeaderActions';
import { SessionCloseButton } from './SessionCloseButton';
import { SessionRestoreButton } from './SessionRestoreButton';

type Props = {
  readonly session: Session;
};

export const SessionHeadActions = ({ session }: Props) => (
  <>
    <OverviewHeaderActions session={session} />
    <SessionHeaderActions session={session} />
    <SessionRestoreButton sessionId={session.id} />
    <SessionCloseButton sessionId={session.id} />
  </>
);
