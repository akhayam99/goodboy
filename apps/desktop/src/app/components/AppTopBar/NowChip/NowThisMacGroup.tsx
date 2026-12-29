import { ICON_SIZE, SelectableRow, StatusDot } from '@goodboy/ui';
import type { CompanionLink } from '../../../../features/companion/hooks/useCompanionLink';
import { IphoneEntry } from '../../../../features/companion/components/IphoneEntry';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { countNoun } from '../../../../shared/utils/countNoun';
import { NAMES } from '../../../../shared/utils/names';
import { NowGroup } from './NowGroup';
import { computerWord } from '../../../../shared/platform/computerWord';

type Props = {
  readonly portsInUse: number | null;
  readonly attention: string | null;
  readonly iphone: CompanionLink;
  readonly onOpenPorts: () => void;
  readonly onClose: () => void;
};

export const NowThisMacGroup = ({ portsInUse, attention, iphone, onOpenPorts, onClose }: Props) => (
  <NowGroup label={`This ${computerWord()}`} tone="neutral">
    {portsInUse === null ? null : (
      <li>
        <SelectableRow
          selected={false}
          onClick={onOpenPorts}
          className="min-h-8 items-center gap-2 rounded-sm px-2 text-meta"
        >
          <CONCEPT_ICONS.monitoring
            size={ICON_SIZE.row}
            aria-hidden
            className="shrink-0 text-muted-foreground"
          />
          <span className="flex-1 truncate text-left text-foreground">
            {portsInUse === 0
              ? 'No ports in use'
              : `${countNoun({ count: portsInUse, one: 'port' })} in use`}
          </span>
          <span className="text-faint-foreground">{NAMES.monitoring}</span>
        </SelectableRow>
      </li>
    )}
    {attention === null ? null : (
      <li>
        <SelectableRow
          selected={false}
          onClick={onOpenPorts}
          className="min-h-8 items-center gap-tight rounded-sm px-2 text-meta"
        >
          <span className="flex size-4 shrink-0 items-center justify-center">
            <StatusDot tone="warning" size="md" />
          </span>
          <span className="flex-1 truncate text-left text-foreground">{attention}</span>
          <span className="text-faint-foreground">{NAMES.monitoring}</span>
        </SelectableRow>
      </li>
    )}
    {iphone.isShown ? (
      <IphoneEntry link={iphone.link} fault={iphone.fault} onSelect={onClose} />
    ) : null}
  </NowGroup>
);
