import { Button } from '@goodboy/ui';
import type { ImportPreview } from '@goodboy/types';
import { NAMES } from '../../../../shared/utils/names';
import type { ImportWorkspaceTargets } from '../../../settings/config-export';
import type { WildcardConsentParams } from '../../wildcardConsent';
import { importFolderLineOf } from './importFolderLineOf';
import { importWorkspaceLineOf } from './importWorkspaceLineOf';
import { replacedNamesLineOf } from './replacedNamesLineOf';
import { ImportAllowRules } from './ImportAllowRules';
import { ImportKeptHosts } from './ImportKeptHosts';
import { ImportScripts } from './ImportScripts';
import { computerWord } from '../../../../shared/platform/computerWord';

const GROUP_LABEL: Readonly<Record<string, string>> = {
  workspaces: 'Workspaces',
  projects: 'Projects',
  skills: 'Skills',
  phaseTemplates: 'Workflows',
  permissionRules: 'Permission rules',
  budgetRules: NAMES.spendCaps,
  scripts: 'Scripts',
  toolBindings: 'Linked integrations',
  appPreferences: 'App preferences',
};

type Props = {
  readonly preview: ImportPreview;
  readonly workspaceTargets: ImportWorkspaceTargets;
  readonly onWorkspaceTargetChange: (params: {
    readonly bundleId: string;
    readonly targetId: string | null;
  }) => void;
  readonly onChooseProjectParent: () => void;
  readonly hasWildcardConsent: boolean;
  readonly onWildcardConsentChange: (params: WildcardConsentParams) => void;
  readonly disabled: boolean;
};

export const ImportPreviewSection = ({
  preview,
  workspaceTargets,
  onWorkspaceTargetChange,
  onChooseProjectParent,
  hasWildcardConsent,
  onWildcardConsentChange,
  disabled,
}: Props) => {
  const folders = preview.projectMatches.filter(
    (project) => !project.hasPath || project.heldBy !== null,
  );
  const hasMissing = folders.some(
    (project) => project.resolvedPath === null && !project.isHere && project.heldBy === null,
  );
  const hasHeld = folders.some((project) => project.heldBy !== null);
  return (
    <div className="flex flex-col gap-default rounded-lg bg-subtle p-default">
      <p className="text-meta text-muted-foreground">
        From Goodboy {preview.manifest.exportedAt.slice(0, 10)}. {preview.manifest.workspaceCount}{' '}
        {preview.manifest.workspaceCount === 1 ? 'workspace' : 'workspaces'},{' '}
        {preview.manifest.projectCount} projects, {preview.manifest.workflowCount} workflows.
      </p>
      {preview.groupStats.length > 0 && (
        <ul className="flex flex-col gap-0.5 text-meta text-muted-foreground">
          {preview.groupStats.map((stat) => (
            <li key={stat.group}>
              {GROUP_LABEL[stat.group] ?? stat.group}: {stat.adds} new, {stat.updates} updated
            </li>
          ))}
        </ul>
      )}
      <ImportAllowRules
        rules={preview.allowRules}
        hasWildcardConsent={hasWildcardConsent}
        onWildcardConsentChange={onWildcardConsentChange}
        isDisabled={disabled}
      />
      <ImportScripts scripts={preview.scripts} />
      <ImportKeptHosts hosts={preview.keptHosts} />
      <ul className="flex flex-col gap-2">
        {preview.workspaceMatches.map((match) => {
          const chosenTarget = workspaceTargets[match.bundleId] ?? null;
          const line = importWorkspaceLineOf({ match, targetId: chosenTarget });
          const replacedLine = replacedNamesLineOf({ names: match.replacedNames });
          return (
            <li
              key={match.bundleId}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted p-2"
            >
              <span className="flex min-w-0 flex-col">
                <span className="text-meta text-foreground">{match.name}</span>
                {line === null ? null : (
                  <span className="text-meta text-muted-foreground">{line}</span>
                )}
                {replacedLine === null ? null : (
                  <span className="text-meta text-muted-foreground">{replacedLine}</span>
                )}
              </span>
              <span className="flex items-center gap-2">
                {match.existingId !== null && (
                  <Button
                    variant={chosenTarget === match.existingId ? 'primary' : 'secondary'}
                    size="sm"
                    disabled={disabled}
                    onClick={() =>
                      onWorkspaceTargetChange({
                        bundleId: match.bundleId,
                        targetId: match.existingId,
                      })
                    }
                  >
                    {match.isDisconnected ? 'Reconnect' : 'Merge into'} {match.name}
                  </Button>
                )}
                <Button
                  variant={chosenTarget === null ? 'primary' : 'secondary'}
                  size="sm"
                  disabled={disabled}
                  onClick={() =>
                    onWorkspaceTargetChange({ bundleId: match.bundleId, targetId: null })
                  }
                >
                  Add as a new workspace
                </Button>
              </span>
            </li>
          );
        })}
      </ul>
      {folders.length > 0 && (
        <div className="flex flex-col gap-2">
          <p className="text-meta text-muted-foreground">
            Choose where these folders are on this {computerWord()}.
          </p>
          <ul className="flex flex-col gap-1">
            {folders.map((project) => (
              <li
                key={project.bundleProjectId}
                className="flex items-center justify-between gap-2 text-meta"
              >
                <span className="text-foreground">{project.name}</span>
                <span className="text-muted-foreground">
                  {importFolderLineOf({ match: project })}
                </span>
              </li>
            ))}
          </ul>
          <Button variant="secondary" size="sm" disabled={disabled} onClick={onChooseProjectParent}>
            Choose folder
          </Button>
          {hasMissing && (
            <p className="text-meta text-faint-foreground">
              Folders that aren't found are skipped, nothing is deleted.
            </p>
          )}
          {hasHeld && (
            <p className="text-meta text-faint-foreground">
              A folder that another workspace has is never moved. Choose another copy, or go on
              without it.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
