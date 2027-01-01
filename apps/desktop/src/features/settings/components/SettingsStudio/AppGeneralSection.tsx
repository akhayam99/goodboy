import { Band } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';
import { ContrastPreferenceField } from './ContrastPreferenceField';
import { GlassPreferenceField } from './GlassPreferenceField';
import { ReopenLastRow } from './ReopenLastRow';
import { ThemePreferenceField } from './ThemePreferenceField';

export const AppGeneralSection = () => (
  <div className="flex flex-col gap-section">
    <Band inset="content" ariaLabel={NAMES.look}>
      <div className="flex flex-col">
        <ThemePreferenceField />
        <GlassPreferenceField />
        <ContrastPreferenceField />
      </div>
    </Band>
    <Band inset="content" label="When the app opens" headingLevel={2}>
      <ReopenLastRow />
    </Band>
  </div>
);
