import { C10NewSessionScene, type C10SceneState } from './C10NewSessionScene';

const RUN_GOAL =
  'Make ledger posts in payments-api safe to retry end to end, and keep ledger-core balances unchanged';

const TWO_PROJECTS = ['payments-api', 'ledger-core'];

const WORKFLOW: C10SceneState = {
  page: { choice: 'workflow', isPreset: true, goal: RUN_GOAL },
  projectNames: TWO_PROJECTS,
};

const ORCHESTRATE: C10SceneState = {
  page: { choice: 'orchestrate', goal: RUN_GOAL },
  projectNames: TWO_PROJECTS,
};

const PICKER: C10SceneState = {
  page: { choice: 'orchestrate', goal: RUN_GOAL },
  projectNames: TWO_PROJECTS,
  hasManyProjects: true,
  isPickerOpen: true,
};

export const U25_C10_NEW_SESSION_SCENES = {
  'c10-start-workflow': () => <C10NewSessionScene state={WORKFLOW} />,
  'c10-start-orchestrate': () => <C10NewSessionScene state={ORCHESTRATE} />,
  'c10-start-projects': () => <C10NewSessionScene state={PICKER} />,
};
