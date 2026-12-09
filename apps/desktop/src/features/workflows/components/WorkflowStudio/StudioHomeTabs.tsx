import { PageTabs } from '@goodboy/ui';
import type { StudioHomeView } from '../../studioHomeView';

type Props = {
  readonly value: StudioHomeView;
  readonly onChange: (view: StudioHomeView) => void;
};

export const StudioHomeTabs = ({ value, onChange }: Props) => (
  <PageTabs
    ariaLabel="Workflows sections"
    value={value}
    onChange={onChange}
    options={[
      { value: 'workflows', label: 'Workflows' },
      { value: 'every', label: 'Run defaults' },
      { value: 'steps', label: 'Saved steps' },
    ]}
  />
);
