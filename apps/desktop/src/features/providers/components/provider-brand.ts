import { Bot, type IconGlyph } from '@goodboy/ui/icons';
import type { ProviderId } from '@goodboy/types';
import {
  ClaudeIcon,
  CopilotIcon,
  CursorIcon,
  GeminiIcon,
  MoonshotIcon,
  OpenAIIcon,
  OpencodeIcon,
  OpenrouterIcon,
} from '@goodboy/ui';

export type ProviderBrand = {
  readonly icon: IconGlyph;
  readonly cssVar: string;
};

export const PROVIDER_BRAND: Record<ProviderId, ProviderBrand> = {
  anthropic: { icon: ClaudeIcon, cssVar: '--color-provider-anthropic' },
  cursor: { icon: CursorIcon, cssVar: '--color-provider-cursor' },
  codex: { icon: OpenAIIcon, cssVar: '--color-provider-codex' },
  gemini: { icon: GeminiIcon, cssVar: '--color-provider-gemini' },
  copilot: { icon: CopilotIcon, cssVar: '--color-provider-copilot' },
  opencode: { icon: OpencodeIcon, cssVar: '--color-provider-opencode' },
  openrouter: { icon: OpenrouterIcon, cssVar: '--color-provider-openrouter' },
  moonshot: { icon: MoonshotIcon, cssVar: '--color-provider-moonshot' },
  custom: { icon: OpencodeIcon, cssVar: '--color-provider-opencode' },
  acp: { icon: Bot, cssVar: '--color-provider-opencode' },
};
