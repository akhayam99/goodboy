import { SegmentedTabs } from '@goodboy/ui';
import type { PromptTab } from './usePromptTabs';

type SwitchParams = {
  readonly next: PromptTab;
};

type Props = {
  readonly tab: PromptTab;
  readonly onSwitch: (params: SwitchParams) => void;
};

const TAB_OPTIONS = [
  { value: 'write', label: 'Write' },
  { value: 'preview', label: 'Preview' },
] as const satisfies ReadonlyArray<{ readonly value: PromptTab; readonly label: string }>;

export const PromptFieldTabBar = ({ tab, onSwitch }: Props) => (
  <div className="flex min-w-0 items-center gap-tight px-2 pt-2">
    <SegmentedTabs
      size="xs"
      ariaLabel="Write or preview"
      options={TAB_OPTIONS}
      value={tab}
      onChange={(next) => onSwitch({ next })}
    />
  </div>
);
