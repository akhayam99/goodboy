import type { TaskMadeParams, TaskShareParams, TaskSource } from '../trackerCreateTypes';
import { TaskSheetBody } from './TaskSheetBody';

type Props = {
  readonly source: TaskSource;
  readonly onClose: () => void;
  readonly onMade?: (params: TaskMadeParams) => void;
  readonly onShare?: (params: TaskShareParams) => void;
};

export const TaskSheet = ({ source, onClose, onMade, onShare }: Props) => (
  <TaskSheetBody
    key={`${source.workspaceId}|${source.permalink}`}
    source={source}
    onClose={onClose}
    onMade={onMade ?? null}
    onShare={onShare ?? null}
  />
);
