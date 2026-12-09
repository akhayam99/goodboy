import { SegmentedTabs } from '@goodboy/ui';
import { WorkflowSection } from './WorkflowSection';

type Props = {
  readonly isOrderKept: boolean;
  readonly isDisabled: boolean;
  readonly onChange: (isOrderKept: boolean) => void;
};

const OPTIONS = [
  { value: 'adapt', label: 'Lead may adapt' },
  { value: 'keep', label: 'Fixed' },
] as const;

export const KeepOrderField = ({ isOrderKept, isDisabled, onChange }: Props) => (
  <WorkflowSection label="Step order" help="Should the Lead change the order?">
    <SegmentedTabs
      ariaLabel="Step order"
      size="sm"
      options={OPTIONS}
      value={isOrderKept ? 'keep' : 'adapt'}
      onChange={(next) => {
        if (isDisabled) {
          return;
        }
        onChange(next === 'keep');
      }}
    />
  </WorkflowSection>
);
