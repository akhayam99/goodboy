import { ListPlus, Play } from '@goodboy/ui/icons';
import { REPORT_COPY } from '../../meetings/report/reportCopy';
import type { ObjectKindDefinition, ReportActionTarget } from '../types';

export type ReportActionFacts = {
  readonly onAddTodo: () => void;
  readonly onStartSession: () => void;
};

export const REPORT_ACTION_KIND: ObjectKindDefinition<ReportActionTarget, ReportActionFacts> = {
  noun: 'action',
  facts: ({ target }) => ({ onAddTodo: target.onAddTodo, onStartSession: target.onStartSession }),
  actions: [
    {
      id: 'reportAction.addTodo',
      label: REPORT_COPY.addTodoLabel,
      icon: ListPlus,
      group: 'act',
      when: () => true,
      run: ({ facts }) => facts.onAddTodo(),
    },
    {
      id: 'reportAction.startSession',
      label: REPORT_COPY.startSessionLabel,
      icon: Play,
      group: 'act',
      when: () => true,
      run: ({ facts }) => facts.onStartSession(),
    },
  ],
};
