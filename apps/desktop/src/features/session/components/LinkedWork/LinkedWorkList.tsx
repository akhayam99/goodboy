import { useId, useState, type ComponentProps } from 'react';
import { Eyebrow } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import type { LinkedWorkView } from '../../hooks/useLinkedWork';
import { ContextExpander } from '../ContextDrawer/ContextExpander';
import { LinkedIssueRow } from './LinkedIssueRow';
import { LinkedTaskList } from './LinkedTaskList';

type Props = Pick<ComponentProps<typeof LinkedTaskList>, 'recordOf' | 'onOpened' | 'onPress'> & {
  readonly sessionId: SessionId;
  readonly work: LinkedWorkView;
};

export const LinkedWorkList = ({ sessionId, work, recordOf, onOpened, onPress }: Props) => {
  const [isEarlierShown, setIsEarlierShown] = useState(false);
  const earlierId = useId();
  const { issues, current, earlier } = work;
  const rows = { sessionId, recordOf, onOpened, onPress };

  return (
    <div data-linked-list="" className="flex min-w-0 flex-col gap-1 not-has-[li,button]:hidden">
      <div className="flex min-w-0 flex-col not-has-[li]:hidden">
        <div className="flex h-7 items-end px-3">
          <Eyebrow label="Linked" />
        </div>
        <LinkedTaskList label="Linked tasks" tasks={current} {...rows} />
        {issues.length === 0 ? null : (
          <ul aria-label="Issues of the pull request" className="flex min-w-0 flex-col">
            {issues.map((issue) => (
              <li key={issue.url}>
                <LinkedIssueRow sessionId={sessionId} issue={issue} onOpened={onOpened} />
              </li>
            ))}
          </ul>
        )}
      </div>
      {earlier.length === 0 ? null : (
        <div className="flex min-w-0 flex-col">
          <div className="flex px-3">
            <ContextExpander
              label="Earlier"
              count={earlier.length}
              isOpen={isEarlierShown}
              controlsId={earlierId}
              onToggle={() => setIsEarlierShown((isShown) => !isShown)}
            />
          </div>
          {isEarlierShown ? (
            <LinkedTaskList id={earlierId} label="Earlier tasks" tasks={earlier} {...rows} />
          ) : null}
        </div>
      )}
    </div>
  );
};
