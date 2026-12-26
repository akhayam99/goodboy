import type { KeyboardEvent } from 'react';
import { RULES_SECTIONS, type RulesSection } from '../../../../features/workspace/rulesSection';
import { SettingsNavRow } from '../../../../shared/components/SettingsNavRow';

type Props = {
  readonly current: RulesSection;
  readonly onSelect: (section: RulesSection) => void;
};

type KeyParams = {
  readonly event: KeyboardEvent<HTMLUListElement>;
};

const STEP_OF_KEY: Readonly<Record<string, number>> = { ArrowDown: 1, ArrowUp: -1 };

const moveFocus = ({ event }: KeyParams): void => {
  const step = STEP_OF_KEY[event.key];
  if (step === undefined) {
    return;
  }
  const rows = Array.from(event.currentTarget.querySelectorAll('button'));
  const at = rows.findIndex((row) => row === document.activeElement);
  const next = rows[at + step];
  if (next === undefined) {
    return;
  }
  event.preventDefault();
  next.focus();
};

export const RulesRail = ({ current, onSelect }: Props) => (
  <nav aria-label="Rules sections" className="relative -left-2 flex flex-col">
    <ul className="flex flex-col gap-0.5" onKeyDown={(event) => moveFocus({ event })}>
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
