import { useEffect, useState, type RefObject } from 'react';
import {
  MODEL_CATALOGS,
  isApiProvider,
  modelIdForSelection,
  remapModelSelection,
  resolveStoredModelSelection,
} from '@goodboy/core/providers';
import { canCallGoodboy } from '@goodboy/core/query-call';
import { Button, cn, Divider, FormActions, tintClasses } from '@goodboy/ui';
import type { CatalogModel, EffortLevel, ModelSelection, ProviderId } from '@goodboy/types';
import { PROVIDER_LABEL } from '../../../features/providers/providerLabel';
import { useCliGate } from '../../../features/providers/hooks/useCliGate';
import { useHiddenModels } from '../../../features/providers/hooks/useHiddenModels';
import { useProviderStanding } from '../../../features/providers/hooks/useProviderStanding';
import { ModelVisibilityLink } from './ModelVisibilityLink';
import { ProviderInlineConnect } from '../../../features/providers/components/ProviderInlineConnect';
import { AxesSection } from './AxesSection';
import { DefaultFooter } from './DefaultFooter';
import { PickerKeysHead } from './PickerKeysHead';
import type { ShortcutId } from '../../keyboard/registry';
import { isWindows } from '../../platform/isWindows';
import type { FocusRequest } from './FocusRequest';
import { ProviderGrid } from './ProviderGrid';
import { RecommendationRow, type RecommendationKind } from './RecommendationRow';
import { NoConnectedProviders } from './NoConnectedProviders';
import { ROUTING_PICKER_CONSTANTS } from './constants';
import { pickerAxesOf } from './pickerAxesOf';
import { recommendationSummary, recommendedRoutingOf } from './recommendationSummary';
import { resolvePickerSelection } from './resolvePickerSelection';
import type { PickedRoute } from './PickedRoute';
import { resolveRouting, type Recommendation } from './resolveRouting';
import { selectionForModel } from './selectionForModel';
import { useCursorMaxModeModels } from './useCursorMaxModeModels';
import { visibleEffortOf } from './visibleEffortOf';
import { useFocusPickedChip } from './useFocusPickedChip';

type PickProviderParams = {
  readonly next: ProviderId | '';
  readonly viewedProvider: ProviderId;
};

type PickSelectionParams = {
  readonly next: ModelSelection;
  readonly provider: ProviderId;
};

type LastUsedRouting = {
  readonly routing: Recommendation;
  readonly active: boolean;
  readonly onSelect: () => void;
};

export type EffortSetting =
  | { readonly editable: false; readonly value?: EffortLevel }
  | { readonly editable: true; readonly value: EffortLevel };

export type PickerCommit = {
  readonly label: string;
  readonly onCommit: (route: PickedRoute) => void;
};

type Props = {
  readonly connectedProviders: ReadonlyArray<ProviderId>;
  readonly provider: ProviderId | '';
  readonly model: string;
  readonly effort: EffortSetting;
  readonly onChange: (route: PickedRoute) => void;
  readonly commit?: PickerCommit;
  readonly onClose: () => void;
  readonly recommendation?: Recommendation;
  readonly recommendationKind?: RecommendationKind;
  readonly lastUsed?: LastUsedRouting;
  readonly onReset?: () => void;
  readonly resetLabel?: string;
  readonly overridden?: boolean;
  readonly defaultSummary?: string;
  readonly availability?: 'run' | 'setup';
  readonly isInline?: boolean;
  readonly isEffortHidden?: boolean;
  readonly isModeRowHidden?: boolean;
  readonly focusRoot?: RefObject<HTMLElement | null>;
  readonly focusRequest?: FocusRequest;
  readonly modelKey?: ShortcutId;
  readonly effortKey?: ShortcutId;
  readonly onConnectionInFlightChange?: (isInFlight: boolean) => void;
};

export const RoutingPickerBody = ({
  connectedProviders,
  provider,
  model,
  effort,
  onChange,
  commit,
  onClose,
  recommendation,
  recommendationKind,
  lastUsed,
  onReset,
  resetLabel = 'Use default',
  overridden,
  defaultSummary,
  availability = 'run',
  isInline = true,
  isEffortHidden = false,
  isModeRowHidden = false,
  focusRoot,
  focusRequest = { group: 'Model', nonce: 0 },
  modelKey,
  effortKey,
  onConnectionInFlightChange,
}: Props) => {
  const separator = isInline ? null : <Divider />;
  const editableEffort = effort.editable ? effort : null;
  const effortValue = effort.value ?? 'medium';
  const recommendedProvider = recommendation?.provider;
  const recommendedModel = recommendation?.model;
  const recommendedEffort = recommendation?.effort;
  const recommendedReason = recommendation?.reason;
  const recommendedLabel = recommendation?.label;
  const routing = resolveRouting({
    providers: ROUTING_PICKER_CONSTANTS.providers,
    provider,
    model,
    effort: effortValue,
    recommendation,
  });
  const isOverridden = overridden === true;
  const isInheritingRecommendation =
    recommendedProvider != null && (routing.isProviderRecommended || overridden === false);
  const [viewProvider, setViewProvider] = useState(routing.provider);
  const [isViewingAuto, setIsViewingAuto] = useState(isInheritingRecommendation);
  const [draftSelection, setDraftSelection] = useState<ModelSelection>(routing.selection);
  const [clampNotice, setClampNotice] = useState(routing.clamped);
  const [connectProvider, setConnectProvider] = useState<ProviderId | null>(null);
  const draftModelId = modelIdForSelection({
    provider: viewProvider,
    selection: draftSelection,
  });
  const viewedRouting = resolveRouting({
    providers: ROUTING_PICKER_CONSTANTS.providers,
    provider: viewProvider,
    model: draftModelId,
    effort: draftSelection.effort ?? effortValue,
  });
  const isViewProviderConnected = connectedProviders.includes(viewProvider);
  const viewedModel =
    viewedRouting.catalog.find((candidate) => candidate.key === viewedRouting.model) ??
    viewedRouting.catalog[0];
  if (viewedModel == null) {
    throw new Error(`provider catalog is empty: ${viewProvider}`);
  }
  const hiddenModels = useHiddenModels();
  const hiddenKeys = new Set(hiddenModels[viewProvider] ?? []);
  const fullAxes = pickerAxesOf({
    routing: viewedRouting,
    model: viewedModel,
    hidden: hiddenModels,
  });
  const axes = {
    ...fullAxes,
    ...(isEffortHidden && { effort: null }),
    ...(isModeRowHidden && { toggles: [] }),
  };
  const cursorModels = MODEL_CATALOGS.cursor.map((entry) => entry.key);
  const maxModeModels = useCursorMaxModeModels({ models: cursorModels });
  const hasMaxModeAdvisory = viewProvider === 'cursor' && maxModeModels.has(viewedModel.key);
  const viewedCliGate = useCliGate({ provider: viewProvider, modelId: viewedModel.key });
  const standing = useProviderStanding({ provider: viewProvider });
  const standingNote = standing === null || standing.standing === 'not-connected' ? null : standing;
  const canCall = canCallGoodboy({ provider: viewProvider, isWindows: isWindows() });

  useEffect(() => {
    if (!isInline) {
      return;
    }
    setViewProvider(routing.provider);
    setIsViewingAuto(isInheritingRecommendation);
    setDraftSelection(routing.selection);
    setClampNotice((current) => routing.clamped ?? current);
    setConnectProvider(null);
  }, [
    isInline,
    isInheritingRecommendation,
    routing.provider,
    routing.model,
    routing.effort,
    model,
    provider,
  ]);

  useFocusPickedChip({ focusRoot, isConnected: isViewProviderConnected, focusRequest });

  const onPickSelection = ({ next, provider: nextProvider }: PickSelectionParams) => {
    const resolved = resolvePickerSelection({
      provider: nextProvider,
      selection: next,
    });
    const nextModelId = modelIdForSelection({ provider: nextProvider, selection: next });
    const applied = resolved.effort;
    const normalized = resolveStoredModelSelection({
      provider: nextProvider,
      id: nextModelId,
      ...(applied != null && { effort: applied }),
    }).selection;
    const appliedSelection =
      nextProvider === 'gemini' && next.effort != null
        ? { ...normalized, effort: next.effort }
        : normalized;
    setDraftSelection(appliedSelection);
    setClampNotice(resolved.notice);
    onChange({ provider: nextProvider, model: nextModelId, effort: applied ?? effortValue });
  };

  const onPickProvider = ({ next, viewedProvider }: PickProviderParams) => {
    setViewProvider(viewedProvider);
    setIsViewingAuto(next === '');
    if (next === '') {
      setDraftSelection(routing.selection);
      onChange({ provider: '', model: '', effort: effortValue });
      return;
    }
    const remapped = remapModelSelection({
      sourceProvider: viewProvider,
      targetProvider: next,
      selection: viewedRouting.selection,
    });
    const nextSelection =
      next === 'gemini'
        ? { ...remapped.selection, effort: viewedRouting.effort }
        : remapped.selection;
    onPickSelection({ next: nextSelection, provider: next });
    setClampNotice(remapped.record.clamped);
  };

  const onPickModel = (nextModel: CatalogModel) => {
    setIsViewingAuto(false);
    const next = selectionForModel({ model: nextModel, effort: viewedRouting.effort });
    onPickSelection({ next, provider: viewProvider });
  };

  return (
    <>
      {!isInline && modelKey != null && effortKey != null ? (
        <PickerKeysHead
          keys={[
            { label: 'Model', id: modelKey },
            ...(visibleEffortOf({ axes }) == null ? [] : [{ label: 'Effort', id: effortKey }]),
          ]}
        />
      ) : null}
      {recommendedProvider != null && (
        <>
          <RecommendationRow
            routing={recommendedRoutingOf({
              provider: recommendedProvider,
              model: recommendedModel,
              effort: recommendedEffort,
            })}
            summary={recommendationSummary({
              provider: recommendedProvider,
              model: recommendedModel,
              effort: recommendedEffort,
            })}
            active={isViewingAuto}
            {...(recommendationKind != null && { kind: recommendationKind })}
            {...(recommendedReason != null && { reason: recommendedReason })}
            {...(recommendedLabel != null && { label: recommendedLabel })}
            onSelect={() => onPickProvider({ next: '', viewedProvider: routing.provider })}
          />
          {lastUsed?.routing.provider != null && (
            <RecommendationRow
              label="Last used here"
              routing={recommendedRoutingOf({
                provider: lastUsed.routing.provider,
                model: lastUsed.routing.model,
                effort: lastUsed.routing.effort,
              })}
              summary={recommendationSummary({
                provider: lastUsed.routing.provider,
                model: lastUsed.routing.model,
                effort: lastUsed.routing.effort,
              })}
              active={lastUsed.active}
              onSelect={lastUsed.onSelect}
            />
          )}
          {separator}
        </>
      )}
      <div className="py-2">
        {connectedProviders.length === 0 && availability === 'run' ? (
          <NoConnectedProviders onNavigate={onClose} />
        ) : (
          <ProviderGrid
            connectedProviders={connectedProviders}
            activeProvider={isViewingAuto ? null : viewProvider}
            secondaryProvider={isViewingAuto ? (recommendedProvider ?? null) : null}
            showDisconnected={availability === 'setup'}
            onNavigateProviders={onClose}
            {...(!isApiProvider({ id: viewProvider }) && {
              trailing: <ModelVisibilityLink provider={viewProvider} onNavigate={onClose} />,
            })}
            onSelect={(id) => {
              const isConnected = connectedProviders.includes(id);
              setViewProvider(id);
              setIsViewingAuto(false);
              setConnectProvider(null);
              if (isConnected === false) {
                const preview = remapModelSelection({
                  sourceProvider: viewProvider,
                  targetProvider: id,
                  selection: viewedRouting.selection,
                });
                setDraftSelection(
                  id === 'gemini'
                    ? { ...preview.selection, effort: viewedRouting.effort }
                    : preview.selection,
                );
                return;
              }
              onPickProvider({ next: id, viewedProvider: id });
            }}
          />
        )}
      </div>
      {standingNote !== null ? (
        <p
          role="note"
          className={cn(
            'px-3 pb-1 text-meta',
            standingNote.standing === 'at-limit'
              ? tintClasses('warning').text
              : 'text-muted-foreground',
          )}
        >
          {PROVIDER_LABEL[viewProvider]} · {standingNote.text}
        </p>
      ) : null}
      {isViewProviderConnected && !canCall ? (
        <p role="note" className="px-3 pb-1 text-meta text-muted-foreground">
          {PROVIDER_LABEL[viewProvider]} · Can&apos;t use your connected tools on Windows
        </p>
      ) : null}
      {separator}
      {connectProvider != null ? (
        <section aria-label="Connect provider" className="min-h-0">
          <ProviderInlineConnect
            providerId={connectProvider}
            onDone={() => setConnectProvider(null)}
            onInFlightChange={(isInFlight) => onConnectionInFlightChange?.(isInFlight)}
          />
        </section>
      ) : null}
      {connectedProviders.length > 0 && !isViewProviderConnected && connectProvider == null && (
        <section aria-label="Models" className="flex items-center gap-tight p-default">
          <p className="flex-1 text-meta text-muted-foreground">
            {PROVIDER_LABEL[viewProvider]} isn't connected
          </p>
          <Button size="sm" onClick={() => setConnectProvider(viewProvider)}>
            Connect {PROVIDER_LABEL[viewProvider]}
          </Button>
        </section>
      )}
      {isViewProviderConnected && connectProvider == null && (
        <>
          {separator}
          <AxesSection
            axes={axes}
            effortValue={viewedRouting.effort}
            canEditEffort={editableEffort != null}
            notice={clampNotice}
            hasMaxModeAdvisory={hasMaxModeAdvisory}
            cliGate={viewedCliGate}
            hiddenKeys={hiddenKeys}
            onModel={(modelKey) => {
              const nextModel = viewedRouting.catalog.find(
                (candidate) => candidate.key === modelKey,
              );
              if (nextModel == null) {
                return;
              }
              onPickModel(nextModel);
            }}
            onEffort={(level) =>
              onPickSelection({
                next: { ...viewedRouting.selection, effort: level },
                provider: viewProvider,
              })
            }
            onVariant={(id) =>
              onPickSelection({
                next: { ...viewedRouting.selection, variant: id },
                provider: viewProvider,
              })
            }
            onToggle={(id) =>
              onPickSelection({
                next: {
                  ...viewedRouting.selection,
                  toggles: {
                    ...viewedRouting.selection.toggles,
                    [id]: !(viewedRouting.selection.toggles?.[id] ?? false),
                  },
                },
                provider: viewProvider,
              })
            }
          />
        </>
      )}
      {defaultSummary != null || (onReset != null && isOverridden) ? (
        <>
          {separator}
          <DefaultFooter
            isChanged={isOverridden}
            defaultSummary={defaultSummary}
            resetLabel={resetLabel}
            onReset={
              onReset == null
                ? undefined
                : () => {
                    onReset();
                    onClose();
                  }
            }
          />
        </>
      ) : null}
      {commit != null && isViewProviderConnected && connectProvider == null && (
        <FormActions className="px-3 pb-4 pt-1">
          <Button
            size="sm"
            disabled={isViewingAuto}
            aria-label={isViewingAuto ? commit.label : `${commit.label} ${viewedModel.label}`}
            onClick={() =>
              commit.onCommit({
                provider: viewProvider,
                model: draftModelId,
                effort: viewedRouting.effort,
              })
            }
          >
            {commit.label}
          </Button>
        </FormActions>
      )}
    </>
  );
};
