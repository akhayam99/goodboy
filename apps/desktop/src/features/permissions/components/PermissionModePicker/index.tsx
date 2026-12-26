import { Check, ChevronDown, X } from '@goodboy/ui/icons';
import {
  AnchoredPopover,
  Chip,
  cn,
  ICON_SIZE,
  tintClasses,
  Tooltip,
  useDropdown,
} from '@goodboy/ui';
import type { ClaudePermissionMode, ProviderId, Session } from '@goodboy/types';
import { modeSupportFor, stricterModeOf } from '@goodboy/core/permissions';
import { useAppStore } from '../../../../store';

import { PROVIDER_LABEL } from '../../../providers/providerLabel';
import {
  DEFAULT_PERMISSION_MODE,
  MODE_COPY,
  PICKER_MODES,
  modeCopyOf,
  pickerModeOf,
} from '../../../../shared/copy/modeCopy';
import { MakeDefaultLine } from '../../../../shared/components/MakeDefaultLine';
import { NAMES } from '../../../../shared/utils/names';
import { FactButton } from '../../../../shared/components/SettingChip/FactButton';
import { FactDot } from '../../../../shared/components/SettingChip/FactDot';
import { useIsSettingFact } from '../../../../shared/components/SettingChip/settingLookContext';

type ReasonParams = {
  readonly mode: ClaudePermissionMode;
};

type LeadModes = Readonly<{
  mode: ClaudePermissionMode;
  base: ClaudePermissionMode;
  rules: ClaudePermissionMode;
}>;

type Props = {
  readonly session: Session;
  readonly activeProvider: ProviderId;
  readonly hasShortcut?: boolean;
  readonly lead?: LeadModes | null;
};

export const PermissionModePicker = ({
  session,
  activeProvider,
  hasShortcut = true,
  lead = null,
}: Props) => {
  const dropdown = useDropdown({
    width: 'w-80',
    expectedHeight: 300,
    ...(hasShortcut && { openEvent: 'goodboy:open-permission-picker' }),
  });
  const { open, close, toggle } = dropdown;
  const setSessionPermissionMode = useAppStore((s) => s.setSessionPermissionMode);
  const workspaceDefault = useAppStore(
    (s) =>
      s.workspaces.find((workspace) => workspace.id === session.workspaceId)
        ?.defaultPermissionMode ?? DEFAULT_PERMISSION_MODE,
  );
  const setWorkspacePermissionDefault = useAppStore((s) => s.setWorkspacePermissionDefault);
  const place = useAppStore(
    (s) =>
      s.workspaces.find((workspace) => workspace.id === session.workspaceId)?.name ??
      'this workspace',
  );
  const shownMode = lead?.mode ?? session.permissionMode;
  const current = modeCopyOf({ mode: shownMode });
  const defaultCopy = modeCopyOf({ mode: workspaceDefault });
  const leadReasonOf = ({ mode }: ReasonParams): string | null => {
    if (lead === null || mode === lead.base || mode === 'plan') {
      return null;
    }
    return stricterModeOf({ modes: [mode, lead.rules] }) === mode
      ? "The Lead's level sets this"
      : `Rules say ${modeCopyOf({ mode: lead.rules }).label}`;
  };
  const unavailableReason = (mode: ClaudePermissionMode): string | null => {
    const support = modeSupportFor({ provider: activeProvider, mode });
    if (support.support !== 'fallback' || support.reason === null) {
      return null;
    }
    return `Not available on ${PROVIDER_LABEL[activeProvider]}: ${support.reason}`;
  };
  const currentUnavailable = unavailableReason(shownMode);
  const runsAs = modeSupportFor({ provider: activeProvider, mode: shownMode }).runsAs;
  const triggerLabel =
    currentUnavailable === null
      ? current.promise
      : `${currentUnavailable}. Runs as ${modeCopyOf({ mode: runsAs }).label}`;
  const tooltipLabel = `${current.label}. ${triggerLabel}`;
  const CurrentIcon = current.icon;
  const isFact = useIsSettingFact();

  const onPick = (mode: ClaudePermissionMode) => {
    void setSessionPermissionMode(session.id, mode);
    close();
  };

  const fact = (
    <Tooltip
      content={triggerLabel}
      {...(hasShortcut && { shortcut: 'session.permissions' as const })}
      isSuppressed={open}
    >
      <FactButton
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${NAMES.edits}: ${current.label}`}
        onClick={toggle}
      >
        {current.label}
      </FactButton>
    </Tooltip>
  );

  const chip = (
    <Tooltip
      content={tooltipLabel}
      {...(hasShortcut && { shortcut: 'session.permissions' as const })}
      isSuppressed={open}
    >
      <Chip
        kind="reference"
        tone="neutral"
        bordered={false}
        as="button"
        onClick={toggle}
        hasPopup="dialog"
        expanded={open}
        ariaLabel={`${NAMES.edits}: ${current.label}`}
        className="gap-2 whitespace-nowrap bg-subtle px-3 py-0.5 hover:bg-hover hover:opacity-100 @max-sm:px-2"
        icon={
          <CurrentIcon
            size={ICON_SIZE.row}
            aria-hidden
            className={tintClasses(current.tone).icon}
          />
        }
        label={
          <span className="text-foreground @max-sm:hidden">
            <span className="text-faint-foreground">{`${NAMES.edits}: `}</span>
            {current.label}
          </span>
        }
        trailing={
          <ChevronDown
            size={ICON_SIZE.row}
            aria-hidden
            className="text-faint-foreground @max-sm:hidden"
          />
        }
      />
    </Tooltip>
  );

  return (
    <>
      {isFact ? <FactDot /> : null}
      <AnchoredPopover
        dropdown={dropdown}
        role="dialog"
        ariaLabel={NAMES.edits}
        className="rounded-lg border-0 bg-subtle py-2 ring-1 ring-border-soft"
        trigger={isFact ? fact : chip}
      >
        <div className="flex items-center px-3 pb-1 pt-1">
          <span className="text-meta text-muted-foreground">What can agents do?</span>
        </div>
        {PICKER_MODES.map((mode) => {
          const copy = MODE_COPY[mode];
          const Icon = copy.icon;
          const isActive = pickerModeOf({ mode: shownMode }) === mode;
          const reason = leadReasonOf({ mode }) ?? unavailableReason(mode);
          const isUnavailable = reason !== null;
          return (
            <button
              key={mode}
              type="button"
              disabled={isUnavailable}
              onClick={() => onPick(mode)}
              className={cn(
                'flex w-full items-start gap-2 px-3 py-2 text-left motion-safe:transition-colors',
                isUnavailable ? 'cursor-not-allowed' : 'hover:bg-hover',
              )}
            >
              <Icon
                size={ICON_SIZE.control}
                aria-hidden
                className={cn(
                  'mt-0.5 shrink-0',
                  isUnavailable ? 'text-disabled-foreground' : tintClasses(copy.tone).icon,
                )}
              />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-center gap-2">
                  <span
                    className={cn(
                      'text-meta',
                      isUnavailable ? 'text-disabled-foreground' : 'text-foreground',
                    )}
                  >
                    {copy.label}
                  </span>
                  {defaultCopy.mode === mode ? (
                    <span className="rounded-sm bg-muted px-1 text-chip text-muted-foreground">
                      Default
                    </span>
                  ) : null}
                </span>
                <span
                  className={cn(
                    'text-meta',
                    isUnavailable ? 'text-disabled-foreground' : 'text-muted-foreground',
                  )}
                >
                  {copy.promise}
                </span>
                {isUnavailable ? (
                  <span className="flex items-center gap-1 text-meta text-muted-foreground">
                    <X size={ICON_SIZE.mark} aria-hidden />
                    {reason}
                  </span>
                ) : null}
              </span>
              {isActive ? (
                <Check
                  size={ICON_SIZE.row}
                  aria-label="Current mode"
                  className="mt-0.5 shrink-0 text-primary"
                />
              ) : null}
            </button>
          );
        })}
        {lead !== null ? null : (
          <div className="px-1 pt-1">
            <MakeDefaultLine
              picked={pickerModeOf({ mode: session.permissionMode })}
              saved={workspaceDefault}
              place={place}
              labelOf={({ value }) => modeCopyOf({ mode: value }).label}
              onSave={async ({ value }) => {
                await setWorkspacePermissionDefault({
                  workspaceId: session.workspaceId,
                  mode: value,
                });
              }}
            />
          </div>
        )}
      </AnchoredPopover>
    </>
  );
};
