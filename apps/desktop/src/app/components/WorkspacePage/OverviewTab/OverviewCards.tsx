import type { Workspace } from '@goodboy/types';
import { useRepoStatus } from '../../../../features/workspace/hooks/useRepoStatus';
import { AccountsCard } from './AccountsCard';
import { MonthCard } from './MonthCard';
import { ProjectsCard } from './ProjectsCard';
import { ProvidersCard } from './ProvidersCard';
import { PullRequestsCard } from './PullRequestsCard';
import { RulesCard } from './RulesCard';
import { WorkersCard } from './WorkersCard';
import { useOverviewAccounts } from './useOverviewAccounts';
import { useOverviewLinks } from './useOverviewLinks';
import { useOverviewMonth } from './useOverviewMonth';
import { useOverviewProjects } from './useOverviewProjects';
import { useOverviewRules } from './useOverviewRules';
import { useOverviewSpend } from './useOverviewSpend';
import { useOverviewWork } from './useOverviewWork';
import { useOverviewWorkers } from './useOverviewWorkers';

type Props = {
  readonly workspace: Workspace;
};

export const OverviewCards = ({ workspace }: Props) => {
  const workspaceId = workspace.id;
  const links = useOverviewLinks();
  const projects = useOverviewProjects({ workspaceId });
  const repoStatus = useRepoStatus({ workspaceId });
  const work = useOverviewWork({ workspaceId });
  const spend = useOverviewSpend({ workspaceId });
  const rules = useOverviewRules({ workspaceId });
  const accounts = useOverviewAccounts({ workspace });
  const workers = useOverviewWorkers({ workspace });
  const month = useOverviewMonth({ workspaceId });
  return (
    <div className="@container">
      <div className="grid grid-cols-1 gap-default @min-[44rem]:grid-cols-3">
        <ProjectsCard
          projects={projects}
          work={work.byProject}
          repoStatus={repoStatus}
          onOpen={links.openProjects}
          onOpenProject={links.openProject}
        />
        <ProvidersCard
          rows={spend.rows}
          onOpen={links.openSpend}
          onOpenProvider={links.openProvider}
        />
        <PullRequestsCard
          pullRequests={work.pullRequests}
          onOpen={links.openBoard}
          onOpenPullRequest={links.openPullRequest}
        />
        <RulesCard rows={rules} onOpen={links.openRules} />
        <AccountsCard
          rows={accounts}
          onOpen={links.openAccounts}
          onOpenAccount={links.openAccount}
        />
        <WorkersCard rows={workers} onOpen={links.openAboutYou} onOpenLead={links.openLead} />
        <MonthCard month={month} spend={spend.month} onOpen={links.openImpact} />
      </div>
    </div>
  );
};
