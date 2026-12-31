import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { knownRecordOf } from '../../inbox/knownRecordOf';
import type { TeamThreadMessage } from '../rows/teamRowTypes';
import { taskKeyPatternOf } from '../work/taskKeyPatternOf';
import type { LookSource } from '../work/threadLookTypes';
import type { ReadTask } from './bugLookTypes';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly messages: ReadonlyArray<Pick<TeamThreadMessage, 'text'>>;
  readonly sources: ReadonlyArray<LookSource>;
};

export const readTaskOf = ({ workspaceId, messages, sources }: Params): ReadTask | null => {
  const state = useAppStore.getState();
  const text = messages.map((message) => message.text).join('\n');
  const said = sources.flatMap(({ place, read }): ReadonlyArray<ReadTask> => {
    if (place?.kind !== 'task' || read === 'none') {
      return [];
    }
    const { recordKey, url } = place;
    const record = knownRecordOf({ state, workspaceId, recordKey });
    if (record?.kind !== 'issue') {
      return [];
    }
    const key = record.identifier;
    const isSaid = taskKeyPatternOf({ key }).test(text) || (url !== '' && text.includes(url));
    return isSaid ? [{ key, recordKey, url }] : [];
  });
  const [task, ...others] = new Map(said.map((one) => [one.recordKey, one])).values();
  return task === undefined || others.length > 0 ? null : task;
};
