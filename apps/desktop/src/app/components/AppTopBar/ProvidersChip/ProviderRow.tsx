import type { LimitsChip } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { cn, ICON_SIZE, Meter, SelectableRow } from '@goodboy/ui';
import { availabilityWordOf } from '../../../../features/providers/availabilityWordOf';
import { useProviderAvailability } from '../../../../features/providers/hooks/useProviderAvailability';
import { formatLimitReset } from '../../../../features/providers/limits/formatLimitReset';
import { NO_USAGE_TEXT } from '../../../../features/providers/limits/noUsageText';
import { usageWindowFactsOf } from '../../../../features/providers/limits/usageWindowFactsOf';
import { PROVIDER_LABEL } from '../../../../features/providers/providerLabel';
import { ProviderMark } from './ProviderMark';

type OpenParams = {
  readonly providerId: ProviderId;
};

type Props = {
  readonly chip: LimitsChip;
  readonly nowMs: number;
  readonly onOpen: (params: OpenParams) => void;
};

type NoteParams = {
  readonly chip: LimitsChip;
  readonly nowMs: number;
};

type ChipParams = {
  readonly chip: LimitsChip;
};

const providerStatusOf = ({ chip, nowMs }: NoteParams): string | null => {
  if (chip.state === 'none') {
    return NO_USAGE_TEXT;
  }
  if (chip.state === 'out') {
    return chip.resetsAt === null
      ? 'Out'
      : `Out until ${formatLimitReset({ iso: chip.resetsAt, nowMs })}`;
  }
  return null;
};

const providerNoteOf = ({ chip }: ChipParams): string | null => {
  if (chip.state === 'none') {
    return `${PROVIDER_LABEL[chip.providerId]} doesn't report its usage to Goodboy.`;
  }
  if (chip.state === 'waiting') {
    return 'No usage reported yet.';
  }
  return chip.state === 'reset' ? 'The limit has reset.' : null;
};

export const ProviderRow = ({ chip, nowMs, onOpen }: Props) => {
  const availability = availabilityWordOf({
    state: useProviderAvailability({ providerId: chip.providerId })?.state,
  });
  const usageStatus = providerStatusOf({ chip, nowMs });
  const status = chip.state === 'out' || availability === null ? usageStatus : availability.word;
  const note = providerNoteOf({ chip });
  return (
    <li className="flex flex-col gap-tight">
      <SelectableRow
        selected={false}
        onClick={() => onOpen({ providerId: chip.providerId })}
        className="min-h-8 items-center gap-tight rounded-sm px-2 text-meta"
      >
        <ProviderMark id={chip.providerId} size={ICON_SIZE.control} />
        <span className="truncate text-left text-ui text-foreground">
          {PROVIDER_LABEL[chip.providerId]}
        </span>
        {chip.plan === null ? null : (
          <span className="truncate text-left text-muted-foreground">{chip.plan}</span>
        )}
        <span
          className={cn(
            'flex-1 truncate text-right',
            chip.state === 'out' || availability?.tone === 'danger'
              ? 'text-danger'
              : 'text-faint-foreground',
          )}
        >
          {status}
        </span>
      </SelectableRow>
      {note === null ? null : <p className="px-2 text-meta text-muted-foreground">{note}</p>}
      {chip.windows.length === 0 ? null : (
        <ul aria-label={`${PROVIDER_LABEL[chip.providerId]} windows`} className="flex flex-col">
          {chip.windows.map((window) => {
            const facts = usageWindowFactsOf({ window, siblings: chip.windows, nowMs });
            return (
              <li
                key={`${window.kind}:${window.model ?? ''}`}
                className="grid min-h-7 grid-cols-[1fr_64px_40px] items-center gap-x-default gap-y-1 px-2 text-meta"
              >
                <span className="truncate text-foreground">{facts.label}</span>
                <Meter
                  label={`${facts.label} used`}
                  value={(facts.fraction ?? 0) * 100}
                  tone={facts.tone}
                />
                <span className="text-right tabular-nums text-foreground">
                  {facts.percentText ?? '0%'}
                </span>
                <span className="col-span-3 truncate tabular-nums text-faint-foreground">
                  {facts.resetText}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
};
