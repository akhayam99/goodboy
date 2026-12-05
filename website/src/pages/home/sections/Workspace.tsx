import './Workspace.css';
import { Chapter } from '../../../components/Chapter';
import { WorkspaceGraph } from '../../../mocks/WorkspaceGraph';

export const Workspace = () => (
  <Chapter
    id="workspace"
    tone="band"
    head={{
      eyebrow: 'Workspace',
      heading: 'Connect your repos once',
      lead: 'You probably work across more than one project. Connect them all to one workspace, and Goodboy opens the worktrees the goal needs.',
    }}
  >
    <div className="workspaceBody" data-reveal="">
      <WorkspaceGraph />
      <p className="workspaceFoot">
        <a
          className="textLink"
          href="/features#context"
          data-see-more=""
          aria-label="See more about workspace"
        >
          See more
        </a>
      </p>
    </div>
  </Chapter>
);
