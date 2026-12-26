import { useEffect, useState } from 'react';
import { X } from '@goodboy/ui/icons';
import type { WorkspaceId } from '@goodboy/types';
import { Button, FormActions, formatError, IconButton } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { useShowToast } from '../../../../shared/components/Toast/useShowToast';
import { pluralize } from '../../../../shared/utils/pluralize';
import {
  applyWorkspaceSettings,
  restorePlan,
  type PagePlan,
  type PlanScope,
} from '../../workspaceSettings/plan';
import { workspaceSettingsSnapshot } from '../../workspaceSettings/snapshot';
import { fieldDef } from '../../workspaceSettings/fields';
import type { WorkspaceSettingField } from '../../pageKeys';
import { loadFlowSources, type FlowSource } from '../../workspaceSettings/sources';
import { FlowPlanPreview } from './FlowPlanPreview';
import { FlowSourcePicker } from './FlowSourcePicker';
import { planPageLabel } from '../../workspaceSettings/planPages';

export type FlowMode = 'copy' | 'restore';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly scope: PlanScope;
  readonly mode: FlowMode;
  readonly onClose: () => void;
};

const SHOWN_FIELDS: ReadonlySet<WorkspaceSettingField> = new Set([
  'permissionMode',
  'instructions',
]);

type PlanParams = {
  readonly plan: ReadonlyArray<PagePlan>;
};

const KEPT_ON_RESTORE: ReadonlySet<string> = new Set(['instructions']);

const openPagesOf = ({ plan }: PlanParams): ReadonlySet<string> =>
  new Set(
    plan
      .filter(
        ({ items }, index) => index === 0 || items.some(({ field }) => SHOWN_FIELDS.has(field)),
      )
      .map(({ page }) => page),
  );

const scopeLabel = ({ scope }: { readonly scope: PlanScope }): string =>
  scope === 'all' ? 'All workspace pages' : planPageLabel({ page: scope });

const toggled = ({
  set,
  key,
}: {
  readonly set: ReadonlySet<string>;
  readonly key: string;
}): ReadonlySet<string> =>
  set.has(key) ? new Set([...set].filter((entry) => entry !== key)) : new Set([...set, key]);

export const WorkspaceSettingsFlow = ({ workspaceId, scope, mode, onClose }: Props) => {
  const workspaceName = useAppStore(
    (s) => s.workspaces.find((workspace) => workspace.id === workspaceId)?.name ?? 'this workspace',
  );
  const [sources, setSources] = useState<ReadonlyArray<FlowSource> | null>(null);
  const [sourceId, setSourceId] = useState<WorkspaceId | null>(null);
  const [step, setStep] = useState<'pick' | 'preview'>(mode === 'copy' ? 'pick' : 'preview');
  const [restore] = useState<ReadonlyArray<PagePlan>>(() =>
    mode === 'restore'
      ? restorePlan({
          scope,
          current: workspaceSettingsSnapshot({ state: useAppStore.getState(), workspaceId }),
        })
      : [],
  );
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(
    mode === 'restore' ? KEPT_ON_RESTORE : new Set(),
  );
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() =>
    openPagesOf({ plan: restore.filter(({ page }) => !KEPT_ON_RESTORE.has(page)) }),
  );
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const showToast = useShowToast();

  useEffect(() => {
    if (mode !== 'copy') {
      return;
    }
    let isCancelled = false;
    loadFlowSources({ workspaceId, scope })
      .then((loaded) => {
        if (!isCancelled) {
          setSources(loaded);
        }
      })
      .catch((err: unknown) => {
        if (!isCancelled) {
          setSources([]);
          setError(formatError(err));
        }
      });
    return () => {
      isCancelled = true;
    };
  }, [mode, scope, workspaceId]);

  const source = sources?.find((candidate) => candidate.id === sourceId) ?? null;
  const plan = mode === 'copy' ? (source?.plan ?? []) : restore;
  const included = plan.filter((page) => !skipped.has(page.page));
  const items = included.flatMap((page) => page.items);
  const count = items.length;
  const title =
    mode === 'copy'
      ? step === 'pick' || source === null
        ? 'Copy settings from…'
        : `Copy from ${source.name} to ${workspaceName}`
      : 'Restore defaults';

  const showPreview = () => {
    setExpanded(openPagesOf({ plan }));
    setStep('preview');
  };

  const valuesOf = (): string => {
    const snapshot = workspaceSettingsSnapshot({ state: useAppStore.getState(), workspaceId });
    return JSON.stringify(items.map(({ field }) => fieldDef({ field }).stored(snapshot)));
  };

  const apply = async () => {
    setIsBusy(true);
    setError(null);
    try {
      await applyWorkspaceSettings({
        state: useAppStore.getState(),
        workspaceId,
        writes: items.map((item) => item.write),
      });
      const saved = valuesOf();
      useAppStore.getState().undoable({
        showToast,
        message:
          mode === 'copy'
            ? `Copied ${pluralize(count, 'setting')} from ${source?.name ?? 'the other workspace'}.`
            : `Restored ${pluralize(count, 'setting')} to the default.`,
        conflictMessage: 'Those settings changed again, so nothing was undone.',
        doneMessage: 'The settings are back as they were.',
        isCurrent: () => valuesOf() === saved,
        undo: () =>
          applyWorkspaceSettings({
            state: useAppStore.getState(),
            workspaceId,
            writes: items.map((item) => item.undo),
          }),
      });
      onClose();
    } catch (err) {
      setError(formatError(err));
      setIsBusy(false);
    }
  };

  return (
    <section
      aria-label={mode === 'copy' ? 'Copy settings from another workspace' : 'Restore defaults'}
      className="flex flex-col gap-default rounded-lg bg-fill p-default"
    >
      <div className="flex min-w-0 items-center gap-2">
        <h2 className="min-w-0 truncate text-ui text-foreground">{title}</h2>
        <span className="truncate text-meta text-faint-foreground">
          {step === 'pick' ? `${scopeLabel({ scope })} · values only` : scopeLabel({ scope })}
        </span>
        <span className="flex-1" />
        <IconButton icon={X} label="Close" variant="ghost" onClick={onClose} />
      </div>

      {step === 'pick' ? (
        <FlowSourcePicker sources={sources} sourceId={sourceId} onPick={setSourceId} />
      ) : (
        <FlowPlanPreview
          mode={mode}
          plan={plan}
          sourceName={source?.name ?? null}
          count={count}
          pageCount={included.length}
          skipped={skipped}
          expanded={expanded}
          onToggleSkip={(page) => setSkipped((current) => toggled({ set: current, key: page }))}
          onToggleOpen={(page) => setExpanded((current) => toggled({ set: current, key: page }))}
        />
      )}

      <FormActions
        error={error}
        leading={
          <span className="text-meta text-faint-foreground">
            {step === 'pick'
              ? 'Nothing changes until you confirm.'
              : 'One change, and you can undo it.'}
          </span>
        }
      >
        <Button variant="ghost" size="sm" onClick={onClose} className="text-muted-foreground">
          Cancel
        </Button>
        {step === 'pick' ? (
          <Button size="sm" disabled={source === null} onClick={showPreview}>
            Preview changes
          </Button>
        ) : (
          <>
            {mode === 'copy' ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setStep('pick')}
                className="text-muted-foreground"
              >
                Back
              </Button>
            ) : null}
            <Button size="sm" isBusy={isBusy} disabled={count === 0} onClick={() => void apply()}>
              {mode === 'copy' ? 'Copy' : 'Restore'} {pluralize(count, 'setting')}
            </Button>
          </>
        )}
      </FormActions>
    </section>
  );
};
