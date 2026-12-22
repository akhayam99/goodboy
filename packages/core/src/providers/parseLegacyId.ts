import type { EffortLevel, ModelSelection, ProviderId } from '@goodboy/types';

type Params = {
  readonly provider: ProviderId;
  readonly id: string;
  readonly effort?: EffortLevel;
};

const LEGACY_SELECTIONS: Readonly<Record<string, ModelSelection>> = {
  'anthropic:claude-opus-5-5': { key: 'opus-5.5' },
  'anthropic:claude-opus-5': { key: 'opus-5' },
  'anthropic:claude-fable-5-2': { key: 'fable-5.2' },
  'anthropic:claude-fable-5-1': { key: 'fable-5.1' },
  'anthropic:claude-fable-5': { key: 'fable-5' },
  'anthropic:claude-opus-4-8': { key: 'opus-4.8' },
  'anthropic:claude-opus-4-7': { key: 'opus-4.7' },
  'anthropic:claude-opus-4-6': { key: 'opus-4.6' },
  'anthropic:claude-sonnet-5-5': { key: 'sonnet-5.5' },
  'anthropic:claude-sonnet-5': { key: 'sonnet-5' },
  'anthropic:claude-sonnet-4-6': { key: 'sonnet-4.6' },
  'anthropic:claude-sonnet-4-5': { key: 'sonnet-5.5' },
  'anthropic:sonnet-4.5': { key: 'sonnet-5.5' },
  'anthropic:claude-haiku-4-5': { key: 'haiku-4.5' },
  'copilot:claude-fable-5': { key: 'fable-5.1' },
  'copilot:fable-5': { key: 'fable-5.1' },
  'copilot:gemini-3.8-flash': { key: 'gemini-4-hydrogen' },
  'copilot:gemini-4-argon': { key: 'gemini-4-hydrogen' },
  'copilot:kimi-k3': { key: 'auto' },
  'cursor:composer-2': {
    key: 'composer-2.5',
    toggles: { thinking: false, fast: false },
  },
  'cursor:composer-2-fast': {
    key: 'composer-2.5',
    toggles: { thinking: false, fast: true },
  },
  'cursor:auto': { key: 'auto', toggles: { thinking: false, fast: false } },
  'cursor:claude-opus-4-7-thinking-high': {
    key: 'opus-4.7',
    effort: 'high',
    toggles: { thinking: true, fast: false },
  },
  'cursor:claude-4.6-sonnet-high': {
    key: 'sonnet-4.6',
    effort: 'high',
    toggles: { thinking: false, fast: false },
  },
  'cursor:claude-4.6-sonnet-medium': {
    key: 'sonnet-4.6',
    effort: 'medium',
    toggles: { thinking: false, fast: false },
  },
  'cursor:gpt-5.5-high': {
    key: 'gpt-5.5',
    effort: 'high',
    toggles: { thinking: false, fast: false },
  },
  'cursor:gpt-5.5-medium': {
    key: 'gpt-5.5',
    effort: 'medium',
    toggles: { thinking: false, fast: false },
  },
  'cursor:gpt-5.3-codex': {
    key: 'gpt-5.3-codex',
    toggles: { thinking: false, fast: false },
  },
  'codex:gpt-6': { key: 'gpt-6', variant: 'astra' },
  'codex:gpt-5.6': { key: 'gpt-5.6-sol' },
  'codex:gpt-5.5': { key: 'gpt-5.5' },
  'codex:gpt-5.4': { key: 'gpt-6.1-terra' },
  'codex:gpt-5.2': { key: 'gpt-6.1-terra' },
  'codex:gpt-5.3-codex': { key: 'gpt-6.1-terra' },
  'codex:gpt-5.3-codex-spark': { key: 'gpt-6-luna' },
  'codex:gpt-5.4-mini': { key: 'gpt-6-luna' },
  'gemini:gemini-3.1-pro': { key: 'gemini-3.1-pro' },
  'gemini:gemini-3.8-flash': { key: 'gemini-4-hydrogen' },
  'gemini:gemini-3.5-flash': { key: 'gemini-4-hydrogen' },
  'opencode:opencode/big-pickle': { key: 'big-pickle' },
  'opencode:opencode/nemotron-3-ultra-free': { key: 'big-pickle' },
  'opencode:nemotron-3-ultra': { key: 'big-pickle' },
  'opencode:opencode/ling-3.0-flash-fin-free': { key: 'big-pickle' },
  'opencode:ling-3.0-flash-fin': { key: 'big-pickle' },
  'opencode:opencode/muse-spark-1.3-contributor-free': { key: 'big-pickle' },
  'opencode:muse-spark-1.3': { key: 'big-pickle' },
  'opencode:opencode/deepseek-v4-flash-free': { key: 'big-pickle' },
  'opencode:opencode/minimax-m3-free': { key: 'big-pickle' },
  'opencode:opencode/minimax-m2.5-free': { key: 'big-pickle' },
  'opencode:opencode/nemotron-3-super-free': { key: 'big-pickle' },
  'opencode:opencode/ring-2.6-1t-free': { key: 'big-pickle' },
  'opencode:minimax-m2.5': { key: 'big-pickle' },
  'opencode:nemotron-3-super': { key: 'big-pickle' },
  'opencode:ring-2.6-1t': { key: 'big-pickle' },
  'opencode:opencode/mimo-v2.5-free': { key: 'mimo-v2.6-flash' },
  'opencode:mimo-v2.5': { key: 'mimo-v2.6-flash' },
  'opencode:opencode/muse-spark-1.2-contributor-free': { key: 'big-pickle' },
  'opencode:muse-spark-1.2': { key: 'big-pickle' },
  'openrouter:openrouter/anthropic/claude-sonnet-4.5': { key: 'sonnet-5.5' },
  'openrouter:sonnet-4.5': { key: 'sonnet-5.5' },
  'openrouter:openrouter/anthropic/claude-opus-4.8': { key: 'opus-4.8' },
  'openrouter:openrouter/openai/gpt-5.4': { key: 'gpt-5.4' },
  'openrouter:openrouter/google/gemini-3.1-pro': { key: 'gemini-3.1-pro' },
  'openrouter:openrouter/deepseek/deepseek-v4': { key: 'deepseek-v4-pro' },
  'openrouter:openrouter/moonshotai/kimi-k2': { key: 'kimi-k2' },
  'openrouter:openrouter/z-ai/glm-5': { key: 'glm-5' },
  'openrouter:openrouter/x-ai/grok-4': { key: 'grok-4.7' },
  'openrouter:deepseek-v4': { key: 'deepseek-v4-pro' },
  'openrouter:grok-4': { key: 'grok-4.7' },
};

export const parseLegacyId = ({ provider, id, effort }: Params): ModelSelection | null => {
  const selection = LEGACY_SELECTIONS[`${provider}:${id}`];
  if (selection == null) {
    return null;
  }
  if (effort == null || selection.effort != null) {
    return selection;
  }
  return { ...selection, effort };
};
