import { mockIPC } from '@tauri-apps/api/mocks';
import { ImpactStudio } from '../../../../../features/impact/components/ImpactStudio';
import { WorkflowStudio } from '../../../../../features/workflows/components/WorkflowStudio';
import { useAppStore } from '../../../../../store';
import { FirstLapFrame } from '../audit/FirstLapFrame';
import { WORKSPACE_ID } from '../flow-audit/fixtures';
import { FramedStudioScene } from './FramedStudioScene';

const noop = () => undefined;

const seedWorkflows = (): void => {
  useAppStore.setState({
    loadPhaseTemplates: async () => undefined,
    loadStepLibrary: async () => undefined,
    setWorkflowStudioVisible: noop,
  });
};

const seedImpact = (): void => {
  mockIPC(() => []);
};

export const U23_FRAME_SCENES = {
  'frame-studio-workflows': () => (
    <FramedStudioScene kind="workflow" place="workflows" seed={seedWorkflows}>
      <WorkflowStudio workspaceId={WORKSPACE_ID} onClose={noop} />
    </FramedStudioScene>
  ),
  'frame-studio-impact': () => (
    <FramedStudioScene kind="impact" place="impact" seed={seedImpact}>
      <ImpactStudio workspaceId={WORKSPACE_ID} onClose={noop} />
    </FramedStudioScene>
  ),
  'frame-first-lap-notice': () => <FirstLapFrame state="lap" isOverview />,
};
