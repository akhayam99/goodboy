import type { TaskMadeParams, TaskShareParams, TaskSource } from '../trackerCreateTypes';
import { TaskSheetBody } from './TaskSheetBody';

type Props = {
  readonly source: TaskSource;
  readonly isWhole?: boolean;
  readonly onClose: () => void;
  readonly onMade?: (params: TaskMadeParams) => void;
  readonly onShare?: (params: TaskShareParams) => void;
};

export const TaskSheet = ({ source, isWhole = false, onClose, onMade, onShare }: Props) => (
  <TaskSheetBody
    key={`${source.workspaceId}|${source.permalink}`}
    source={source}
    isWhole={isWhole}
    onClose={onClose}
    onMade={onMade ?? null}
    onShare={onShare ?? null}
  />
);
