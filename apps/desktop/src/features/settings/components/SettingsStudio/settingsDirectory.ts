import type { Tone } from '@goodboy/ui';
import type { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import type { SettingsPageScope, SettingsScopeChange } from '../../settingsFocus';
import {
  APP_SECTIONS,
  IPHONE_SECTION_ID,
  appSectionOf,
  type AppSection,
} from '../../pages/appSections';
import type { RailSubtitles } from './railSubtitles';
import { computerWord } from '../../../../shared/platform/computerWord';

type Concept = keyof typeof CONCEPT_ICONS;

export type SettingsAttention = {
  readonly text: string;
  readonly tone: Tone;
};

type SettingsPage = {
  readonly key: string;
  readonly label: string;
  readonly attention: SettingsAttention | null;
  readonly target: SettingsScopeChange;
  readonly isHidden?: boolean;
  readonly searchAliases?: ReadonlyArray<string>;
};

export type SettingsGroup = {
  readonly scope: SettingsPageScope;
  readonly label: string;
  readonly concept: Concept;
  readonly place: string;
  readonly attention: string | undefined;
  readonly tone: Tone | undefined;
  readonly pages: ReadonlyArray<SettingsPage>;
};

export type SettingsStatus = {
  readonly subtitles: RailSubtitles;
};

type Params = {
  readonly status: SettingsStatus;
  readonly isIphonePaired?: boolean;
};

const ATTENTION_TONES: ReadonlyArray<Tone> = ['info', 'warning', 'danger'];

const attentionOf = ({
  text,
  tone,
}: {
  readonly text: string | undefined;
  readonly tone: Tone | undefined;
}): SettingsAttention | null => {
  if (text === undefined || tone === undefined || !ATTENTION_TONES.includes(tone)) {
    return null;
  }
  return { text, tone };
};

const appAttention = ({
  section,
  subtitles,
}: {
  readonly section: AppSection;
  readonly subtitles: RailSubtitles;
}): SettingsAttention | null => {
  if (section === 'backup') {
    return attentionOf({ text: subtitles.updatesText, tone: subtitles.updatesTone });
  }
  if (section === 'storage') {
    return attentionOf({ text: subtitles.storageText, tone: subtitles.storageTone });
  }
  return null;
};

const THIS_MAC = `This ${computerWord()}`;

const appGroup = ({ status, isIphonePaired = false }: Params): SettingsGroup => ({
  scope: 'app',
  label: THIS_MAC,
  concept: 'settings',
  place: THIS_MAC,
  attention: undefined,
  tone: undefined,
  pages: APP_SECTIONS.map((section): SettingsPage => ({
    key: `app:${section.id}`,
    label: section.label,
    attention: appAttention({ section: section.id, subtitles: status.subtitles }),
    target: { scope: 'app', section: section.id },
    isHidden: section.id === IPHONE_SECTION_ID && !isIphonePaired,
    searchAliases: section.searchAliases,
  })),
});

export const settingsDirectory = (params: Params): ReadonlyArray<SettingsGroup> => [
  appGroup(params),
];

type PageKeyParams = {
  readonly section?: string;
};

export const settingsPageKey = ({ section }: PageKeyParams): string =>
  `app:${appSectionOf({ section })}`;
