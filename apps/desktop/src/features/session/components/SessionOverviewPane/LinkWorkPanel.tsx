import { useMemo, useState, type ReactNode } from 'react';
import { formatError } from '@goodboy/ui';
import type { IsoDateTime, Session, SessionExternalTaskProvider } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { LaunchExternalTask } from '../../../inbox/launchSpecFor';
import type { LinkChoice } from './linkScope';
import { LinkWorkPicker } from './LinkWorkPicker';
import { taskKey } from './linkWorkRows';
import { useLinkWorkItems, type LinkWorkItems } from './useLinkWorkItems';

const NO_KEYS: ReadonlyArray<string> = [];

type LinkedParams = {
  readonly recordOf: LinkWorkItems['recordOf'];
};

type Props = {
  readonly renderLinked?: (params: LinkedParams) => ReactNode;
  readonly linkedKeys?: ReadonlyArray<string>;
  readonly initialQuery?: string;
  readonly initialSource?: SessionExternalTaskProvider;
  readonly session: Session;
  readonly onLinked: () => void;
  readonly onClose: () => void;
};

export const LinkWorkPanel = ({
  session,
  onLinked,
  onClose,
  initialQuery = '',
  initialSource,
  renderLinked,
  linkedKeys = NO_KEYS,
}: Props) => {
  const [isLeadFirst] = useState(linkedKeys.length > 0);
  const [query, setQuery] = useState(initialQuery);
  const [error, setError] = useState<string | null>(null);
  const [isLinking, setIsLinking] = useState(false);
  const linkSessionExternalTask = useAppStore((state) => state.linkSessionExternalTask);
  const starExternalTask = useAppStore((state) => state.starExternalTask);
  const work = useLinkWorkItems({
    sessionId: session.id,
    workspaceId: session.workspaceId,
    query,
  });

  const isOwnListShown = renderLinked !== undefined && query.trim() === '';
  const items = useMemo(
    () =>
      isOwnListShown
        ? work.items.filter(({ task }) => !work.linkedKeys.has(taskKey({ task })))
        : work.items,
    [isOwnListShown, work.items, work.linkedKeys],
  );

  const link = async (task: LaunchExternalTask, choice: LinkChoice): Promise<void> => {
    setError(null);
    setIsLinking(true);
    const createdAt = new Date().toISOString() as IsoDateTime;
    try {
      await linkSessionExternalTask(session.id, {
        ...task,
        createdAt,
        relation: choice.relation,
      });
      onLinked();
    } catch (linkError: unknown) {
      setError(formatError(linkError));
    } finally {
      setIsLinking(false);
    }
  };

  const star = async (task: LaunchExternalTask): Promise<void> => {
    setError(null);
    setIsLinking(true);
    try {
      await starExternalTask({ workspaceId: session.workspaceId, task });
      onLinked();
    } catch (starError: unknown) {
      setError(formatError(starError));
    } finally {
      setIsLinking(false);
    }
  };

  return (
    <LinkWorkPicker
      query={query}
      onQueryChange={setQuery}
      items={items}
      lookedUp={work.lookedUp}
      linkedKeys={work.linkedKeys}
      starredKeys={work.starredKeys}
      sources={work.sources}
      {...(initialSource !== undefined ? { initialSource } : {})}
      isLoading={work.isLoading}
      isLinking={isLinking}
      error={error}
      {...(renderLinked !== undefined ? { lead: renderLinked({ recordOf: work.recordOf }) } : {})}
      leadKeys={linkedKeys}
      isLeadFirst={isLeadFirst}
      onLink={(task, choice) => void link(task, choice)}
      onStar={(task) => void star(task)}
      onClose={onClose}
    />
  );
};
