import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import type { Session } from '@goodboy/types';
import { sessionTitle } from '../../../../shared/utils/sessionTitle';
import type { LookBase } from './lookParams';

type Params = Pick<LookBase, 'handles'> & {
  readonly session: Session;
};

export const sessionRefOf = ({ session, handles }: Params) => ({
  handle: handles.handleOf({ kind: 'session', value: session.id }),
  title: untrustedBlock({ source: 'a session title', text: sessionTitle({ session }) }),
});
