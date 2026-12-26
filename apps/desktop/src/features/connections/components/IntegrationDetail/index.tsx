import { PaneShell, RefreshIconButton, ScrollFade } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import {
  IntegrationGlyph,
  type IntegrationGlyphProvider,
} from '../../../../shared/components/IntegrationGlyph';
import { useHeldConnect } from '../../../../shared/hooks/useHeldConnect';
import { useStudioBack } from '../../../../shared/hooks/useStudioBack';
import { NAMES } from '../../../../shared/utils/names';
import { IntegrationMenu } from '../../../actions/IntegrationMenu';
import { ConnectTool } from '../../../connect/ConnectTool';
import { useToolPage } from '../../hooks/useToolPage';
import { GithubBody } from './GithubBody';
import { ToneWord } from '../ToneWord';
import { ToolBody } from './ToolBody';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly workspaceName: string;
  readonly tool: IntegrationGlyphProvider;
  readonly onUp: () => void;
};

export const IntegrationDetail = ({ workspaceId, workspaceName, tool, onUp }: Props) => {
  const back = useStudioBack({ word: NAMES.accounts, onBack: onUp });
  const page = useToolPage({ workspaceId, tool });
  const { label, binding, toolState } = page;
  const { isConnecting, release } = useHeldConnect({ isConnected: binding !== null });

  return (
    <PaneShell
      page="connections"
      back={back}
      scroll="body"
      title={
        <span className="inline-flex min-w-0 items-center gap-tight">
          <span aria-hidden className="inline-flex shrink-0">
            <IntegrationGlyph provider={tool} />
          </span>
          {label}
        </span>
      }
      meta={
        <ToneWord
          word={toolState.word}
          tone={toolState.tone}
          dataAttributes={{ 'data-tool-state': toolState.kind }}
        />
      }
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
        {binding !== null && !isConnecting ? (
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
        {tool !== 'github' && (binding === null || isConnecting) ? (
          <ConnectTool workspaceId={workspaceId} tool={tool} onDone={release} />
        ) : null}
      </ScrollFade>
    </PaneShell>
  );
};
