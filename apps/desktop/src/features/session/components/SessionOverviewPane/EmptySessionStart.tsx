import type { Session } from '@goodboy/types';
import { StartRun } from '../StartRun/StartRun';

type Props = {
  readonly session: Session;
};

const PLACEHOLDER = 'What should it do?';

export const EmptySessionStart = ({ session }: Props) => (
  <StartRun workspaceId={session.workspaceId} sessionId={session.id} placeholder={PLACEHOLDER} />
);
