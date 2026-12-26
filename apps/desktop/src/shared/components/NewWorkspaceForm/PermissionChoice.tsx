import { useShallow } from 'zustand/react/shallow';
import { SegmentedTabs } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { DEFAULT_MODE_COPY } from '../../copy/defaultModeCopy';
import { MODE_COPY, PICKER_MODES, type PickerMode } from '../../copy/modeCopy';
import { runsAsLineOf } from '../../copy/runsAsLineOf';

const LEAD_RULE = 'A Lead never goes past it.';

type Props = {
  readonly mode: PickerMode;
  readonly isBusy: boolean;
  readonly onChange: (mode: PickerMode) => void;
};

export const PermissionChoice = ({ mode, isBusy, onChange }: Props) => {
  const agents = useAppStore(
    useShallow((state) =>
      state.providers.filter((provider) => provider.connection === 'connected'),
    ),
  );
  const runsAsLine = runsAsLineOf({ mode, agents });
  const facts = [MODE_COPY[mode].promise, runsAsLine, LEAD_RULE].filter((fact) => fact !== null);
  return (
    <div className="flex flex-col gap-tight">
      <SegmentedTabs
        ariaLabel={DEFAULT_MODE_COPY.label}
        size="sm"
        value={mode}
        options={PICKER_MODES.map((option) => ({
          value: option,
          label: MODE_COPY[option].label,
          disabled: isBusy,
        }))}
        onChange={onChange}
      />
      <p aria-live="polite" className="text-meta text-faint-foreground">
        {facts.join(' ')}
      </p>
    </div>
  );
};
