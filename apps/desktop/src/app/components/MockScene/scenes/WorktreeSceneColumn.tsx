import type { ReactNode } from 'react';
import { UnderTrailContext } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { SessionHead } from '../../SessionHead';
import { SessionHeadFrame } from '../../../../features/session/components/SessionHeadFrame';
import { CommentDrawerColumn } from './CommentDrawerColumn';

type Props = {
  readonly headSession?: Session;
  readonly children: ReactNode;
};

export const WorktreeSceneColumn = ({ headSession, children }: Props) => (
  <div className="flex h-full min-h-0 min-w-0">
    {headSession === undefined ? (
      <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">{children}</div>
    ) : (
      <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
        <SessionHeadFrame head={<SessionHead session={headSession} />}>
          <UnderTrailContext.Provider value>
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
          </UnderTrailContext.Provider>
        </SessionHeadFrame>
      </div>
    )}
    <CommentDrawerColumn />
  </div>
);
