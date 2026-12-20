import { PANE_RHYTHM, cn } from '@goodboy/ui';
import { SettingsNavRow } from '../../../../shared/components/SettingsNavRow';
import { SettingsRailHeading } from '../../../../features/settings/components/SettingsStudio/SettingsRailHeading';
import { RULES_GROUPS, type RulesSection } from '../../../../features/workspace/rulesSection';

type Props = {
  readonly current: RulesSection;
  readonly onSelect: (section: RulesSection) => void;
};

export const RulesRail = ({ current, onSelect }: Props) => (
  <nav
    aria-label="Rules sections"
    className={cn('flex flex-col gap-section', PANE_RHYTHM.navRail.body)}
  >
    {RULES_GROUPS.map((group) => (
      <div key={group.label} className="flex flex-col gap-tight">
        <SettingsRailHeading label={group.label} />
        <ul aria-label={group.label} className="flex flex-col gap-0.5">
          {group.sections.map((section) => (
            <li key={section.id} data-rules-section={section.id}>
              <SettingsNavRow
                label={section.label}
                isCurrent={section.id === current}
                onClick={() => onSelect(section.id)}
              />
            </li>
          ))}
        </ul>
      </div>
    ))}
  </nav>
);
