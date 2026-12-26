import { RULES_SECTIONS, type RulesSection } from '../../../../features/workspace/rulesSection';
import { SettingsNavRow } from '../../../../shared/components/SettingsNavRow';
import { moveRowFocus } from '../../../../shared/utils/moveRowFocus';

type Props = {
  readonly current: RulesSection;
  readonly onSelect: (section: RulesSection) => void;
};

export const RulesRail = ({ current, onSelect }: Props) => (
  <nav aria-label="Rules sections" className="relative -left-2 flex flex-col">
    <ul className="flex flex-col gap-0.5" onKeyDown={(event) => moveRowFocus({ event })}>
      {RULES_SECTIONS.map((section) => (
        <li key={section.id} data-rules-section={section.id}>
          <SettingsNavRow
            label={section.label}
            isCurrent={section.id === current}
            onClick={() => onSelect(section.id)}
          />
        </li>
      ))}
    </ul>
  </nav>
);
