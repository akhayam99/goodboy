import { Band } from '@goodboy/ui';
import { AwayAlertsBand } from './AwayAlertsBand';
import { ContrastPreferenceField } from './ContrastPreferenceField';
import { GlassPreferenceField } from './GlassPreferenceField';
import { ReopenLastRow } from './ReopenLastRow';
import { ThemePreferenceField } from './ThemePreferenceField';
import { UsageLimitsBand } from './UsageLimitsBand';

export const AppGeneralSection = () => (
  <div className="flex flex-col gap-section">
    <Band inset="content" label="Look" headingLevel={2}>
      <div className="flex flex-col">
        <ThemePreferenceField />
        <GlassPreferenceField />
        <ContrastPreferenceField />
      </div>
    </Band>
    <AwayAlertsBand />
    <UsageLimitsBand />
    <Band inset="content" label="When the app opens" headingLevel={2}>
      <ReopenLastRow />
    </Band>
  </div>
);
