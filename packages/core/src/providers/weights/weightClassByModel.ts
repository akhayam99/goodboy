import type { WeightClass } from '@goodboy/types/weights';

type WeightException = Readonly<{
  weight: WeightClass;
  reason: string;
}>;

const NEON_HEAVY: WeightException = {
  weight: 'heavy',
  reason: 'Gemini 4 Neon is the heavy step of the ladder although it costs mid',
};

const HYDROGEN_LIGHT: WeightException = {
  weight: 'light',
  reason: 'Gemini 4 Hydrogen is the light step of the ladder although a host prices it mid',
};

const FLASH_LIGHT: WeightException = {
  weight: 'light',
  reason: 'Gemini Flash is light on the Gemini provider, and Cursor prices it mid',
};

const HIGHSPEED_STANDARD: WeightException = {
  weight: 'standard',
  reason: 'Kimi K3.1 Pro HighSpeed is the same model as Pro, only faster, so it stays standard',
};

export const WEIGHT_CLASS_BY_MODEL: Readonly<Record<string, WeightException>> = {
  'gemini:gemini-4-neon': NEON_HEAVY,
  'cursor:gemini-4-neon': NEON_HEAVY,
  'cursor:gemini-4-hydrogen': HYDROGEN_LIGHT,
  'copilot:gemini-4-hydrogen': HYDROGEN_LIGHT,
  'cursor:gemini-3.8-flash': FLASH_LIGHT,
  'cursor:gemini-3.7-flash': FLASH_LIGHT,
  'cursor:gemini-3.6-flash': FLASH_LIGHT,
  'cursor:gemini-3.5-flash': FLASH_LIGHT,
  'cursor:gemini-3-flash': FLASH_LIGHT,
  'moonshot:kimi-k3.1-pro-highspeed': HIGHSPEED_STANDARD,
};
