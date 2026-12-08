import { PaneShell, RefreshIconButton, ScrollFade, tintClasses } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../shared/components/conceptIcons';
import {
  IntegrationGlyph,
  type IntegrationGlyphProvider,
} from '../../../../shared/components/IntegrationGlyph';
import { StudioTrail } from '../../../../shared/components/StudioShell/StudioTrail';
import { NAMES } from '../../../../shared/utils/names';
import { IntegrationMenu } from '../../../actions/IntegrationMenu';
import { useToolPage } from '../../hooks/useToolPage';
import { GithubBody } from './GithubBody';
import { StateWord } from './StateWord';
import { ToolBody } from './ToolBody';
import { ToolSetupSection } from './ToolSetupSection';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly workspaceName: string;
  readonly tool: IntegrationGlyphProvider;
  readonly onUp: () => void;
};

export const IntegrationDetail = ({ workspaceId, workspaceName, tool, onUp }: Props) => {
  const page = useToolPage({ workspaceId, tool });
  const { label, binding, toolState } = page;

  return (
    <>
      <StudioTrail
        segments={[
          {
            id: 'connections',
            label: NAMES.accounts,
            icon: CONCEPT_ICONS.connections,
            iconClassName: tintClasses(CONCEPT_TONE.connections).icon,
            onSelect: onUp,
          },
          {
            id: tool,
            label,
            icon: CONCEPT_ICONS.connections,
            glyph: <IntegrationGlyph provider={tool} size="xs" />,
          },
        ]}
      />
      <PaneShell
        page="connections"
        scroll="body"
        title={
          <span className="inline-flex min-w-0 items-center gap-tight">
            <span aria-hidden className="inline-flex shrink-0">
              <IntegrationGlyph provider={tool} />
            </span>
            {label}
          </span>
        }
        badge={<StateWord toolState={toolState} />}
        actions={
          page.isConnected ? (
            <>
              <RefreshIconButton
                label={`Check ${label} again`}
                isLoading={page.isChecking}
                error={page.checkError}
                onClick={() => void page.check()}
              />
              <IntegrationMenu target={page.target} />
            </>
          ) : null
        }
      >
        <ScrollFade viewportClassName="flex flex-col gap-section pb-section">
          {binding !== null ? (
            <ToolBody
              workspaceId={workspaceId}
              workspaceName={workspaceName}
              binding={binding}
              label={label}
              toolState={toolState}
            />
          ) : null}
          {page.isGithub ? (
            <GithubBody
              workspaceId={workspaceId}
              workspaceName={workspaceName}
              isConnected={page.isConnected}
              connection={page.github}
            />
          ) : null}
          {binding === null && tool !== 'github' ? (
            <ToolSetupSection workspaceId={workspaceId} tool={tool} label={label} />
          ) : null}
        </ScrollFade>
      </PaneShell>
    </>
  );
};
