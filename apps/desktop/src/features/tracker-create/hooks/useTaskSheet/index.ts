import { useRef, useState } from 'react';
import { useAppStore } from '../../../../store';
import { isAttributionEnabled } from '../../../../shared/utils/attribution';
import { createTask, type CreateTaskResult } from '../../createTask';
import { readTasksMadeFrom } from '../../hosts/readTasksMadeFrom';
import { taskBodyOf } from '../../taskBodyOf';
import { taskEndingLinesOf } from '../../taskEndingLinesOf';
import { taskEndingOf } from '../../taskEndingOf';
import { taskStopOf, type TaskStop } from '../../taskStopOf';
import type {
  CreatedTask,
  TaskHost,
  TaskMadeParams,
  TaskPlace,
  TaskSource,
} from '../../trackerCreateTypes';
import { useKeyedRead } from '../../../../shared/hooks/useKeyedRead';
import { useTaskHosts } from '../useTaskHosts';
import { useTaskPlace, type TaskPlaceState } from '../useTaskPlace';
import { useTaskWords, type TaskWordsState } from '../useTaskWords';

type Params = {
  readonly source: TaskSource;
  readonly onMade: ((params: TaskMadeParams) => void) | null;
};

export type TaskTrouble = {
  readonly result: Exclude<
    CreateTaskResult,
    { readonly kind: 'made' } | { readonly kind: 'there' }
  >;
  readonly host: TaskHost;
  readonly place: TaskPlace;
};

export type TaskSheetState = {
  readonly hosts: ReadonlyArray<TaskHost>;
  readonly isHostListRead: boolean;
  readonly isHostListFailed: boolean;
  readonly retryHosts: () => void;
  readonly where: TaskPlaceState;
  readonly words: TaskWordsState;
  readonly ending: ReadonlyArray<string>;
  readonly known: ReadonlyArray<CreatedTask>;
  readonly stop: TaskStop | null;
  readonly isCreating: boolean;
  readonly trouble: TaskTrouble | null;
  readonly made: CreatedTask | null;
  readonly create: () => Promise<void>;
  readonly forgetTrouble: () => void;
};

export const useTaskSheet = ({ source, onMade }: Params): TaskSheetState => {
  const { workspaceId, permalink } = source;
  const hostList = useTaskHosts({ workspaceId });
  const { hosts } = hostList;
  const isSigned = useAppStore((state) =>
    isAttributionEnabled({ overrides: state.workspaceOverrides[workspaceId] }),
  );
  const where = useTaskPlace({ source, hosts });
  const words = useTaskWords({ source });
  const before = useKeyedRead({ key: permalink, run: () => readTasksMadeFrom({ permalink }) });
  const [requestId] = useState(() => crypto.randomUUID());
  const [found, setFound] = useState<ReadonlyArray<CreatedTask>>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [trouble, setTrouble] = useState<TaskTrouble | null>(null);
  const [made, setMade] = useState<CreatedTask | null>(null);
  const isTaken = useRef(false);

  const { host, place, personId } = where;
  const kind = where.kind.value;
  const known = [
    ...(before.value ?? []),
    ...found.filter(({ url }) => before.value?.some((task) => task.url === url) !== true),
  ];
  const stop = taskStopOf({
    title: words.title,
    isWriting: words.isWriting,
    hasPlace: place !== null,
    isKindWaited: host?.id === 'jira',
    kind,
    personId,
  });

  const create = async (): Promise<void> => {
    if (isTaken.current || stop !== null || host === null || place === null || made !== null) {
      return;
    }
    isTaken.current = true;
    setIsCreating(true);
    const wasUnsure = trouble?.result.kind === 'unsure';
    const result = await createTask({
      source,
      host,
      place,
      typeId: kind?.typeId ?? null,
      title: words.title,
      body: taskBodyOf({ text: words.text, permalink, isSigned }),
      personId,
      requestId,
      known,
    });
    const isFormOver = result.kind === 'made' || (result.kind === 'there' && wasUnsure);
    if (result.kind === 'made' || result.kind === 'there') {
      onMade?.({ task: result.task, isFormOver });
    }
    isTaken.current = false;
    setIsCreating(false);
    if (result.kind === 'made' || (result.kind === 'there' && wasUnsure)) {
      setTrouble(null);
      setMade(result.task);
      return;
    }
    if (result.kind === 'there') {
      setTrouble(null);
      setFound((current) => [...current, result.task]);
      return;
    }
    setTrouble({ result, host, place });
  };

  return {
    hosts,
    isHostListRead: hostList.isRead,
    isHostListFailed: hostList.isFailed,
    retryHosts: hostList.retry,
    where,
    words,
    ending: taskEndingLinesOf({
      ending: taskEndingOf({ text: words.text, permalink, isSigned }),
      source,
    }),
    known,
    stop,
    isCreating,
    trouble,
    made,
    create,
    forgetTrouble: () => setTrouble(null),
  };
};
