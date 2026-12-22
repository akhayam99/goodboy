import { openAssistantDock } from '../../shared/navigation/openAssistantDock';
import { loadAssistantPane } from './loadAssistantPane';

type Params = {
  readonly isWide: boolean;
};

export const openAssistantChat = ({ isWide }: Params): void => {
  openAssistantDock({ isWide });
  void loadAssistantPane();
};
