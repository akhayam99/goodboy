export type CustomPresetDomain = 'api' | 'local';

export type PublicCatalog = {
  readonly keyPath: string;
  readonly modelsPath: string;
};

export type CustomPreset = {
  readonly key: string;
  readonly name: string;
  readonly domain: CustomPresetDomain;
  readonly baseUrl: string;
  readonly keyPlaceholder: string | null;
  readonly sourceUrl: string;
  readonly publicCatalog?: PublicCatalog;
};

export const CUSTOM_PRESETS: ReadonlyArray<CustomPreset> = [
  {
    key: 'groq',
    name: 'Groq',
    domain: 'api',
    baseUrl: 'https://api.groq.com/openai/v1',
    keyPlaceholder: null,
    sourceUrl: 'https://console.groq.com/docs/openai',
  },
  {
    key: 'deepseek',
    name: 'DeepSeek',
    domain: 'api',
    baseUrl: 'https://api.deepseek.com',
    keyPlaceholder: null,
    sourceUrl: 'https://api-docs.deepseek.com/',
  },
  {
    key: 'xai',
    name: 'xAI',
    domain: 'api',
    baseUrl: 'https://api.x.ai/v1',
    keyPlaceholder: null,
    sourceUrl: 'https://docs.grok.com/docs/overview',
  },
  {
    key: 'together',
    name: 'Together AI',
    domain: 'api',
    baseUrl: 'https://api.together.ai/v1',
    keyPlaceholder: null,
    sourceUrl: 'https://docs.together.ai/docs/openai-api-compatibility',
  },
  {
    key: 'fireworks',
    name: 'Fireworks',
    domain: 'api',
    baseUrl: 'https://api.fireworks.ai/inference/v1',
    keyPlaceholder: null,
    sourceUrl: 'https://docs.fireworks.ai/tools-sdks/openai-compatibility',
  },
  {
    key: 'cerebras',
    name: 'Cerebras',
    domain: 'api',
    baseUrl: 'https://api.cerebras.ai/v1',
    keyPlaceholder: null,
    sourceUrl: 'https://inference-docs.cerebras.ai/resources/openai',
  },
  {
    key: 'zai',
    name: 'Z.ai GLM',
    domain: 'api',
    baseUrl: 'https://api.z.ai/api/paas/v4',
    keyPlaceholder: null,
    sourceUrl: 'https://docs.z.ai/guides/overview/quick-start',
  },
  {
    key: 'mistral',
    name: 'Mistral',
    domain: 'api',
    baseUrl: 'https://api.mistral.ai/v1',
    keyPlaceholder: null,
    sourceUrl: 'https://docs.mistral.ai/api/endpoint/models',
  },
  {
    key: 'trustedrouter',
    name: 'TrustedRouter',
    domain: 'api',
    baseUrl: 'https://api.trustedrouter.com/v1',
    keyPlaceholder: null,
    sourceUrl: 'https://trustedrouter.com/docs',
    publicCatalog: {
      keyPath: '/key',
      modelsPath: '/models?output_modalities=text&view=compact',
    },
  },
  {
    key: 'vercel-ai-gateway',
    name: 'Vercel AI Gateway',
    domain: 'api',
    baseUrl: 'https://ai-gateway.vercel.sh/v1',
    keyPlaceholder: null,
    sourceUrl: 'https://vercel.com/docs/ai-gateway/sdks-and-apis/rest-api',
    publicCatalog: {
      keyPath: '/credits',
      modelsPath: '/models',
    },
  },
  {
    key: 'ollama',
    name: 'Ollama',
    domain: 'local',
    baseUrl: 'http://localhost:11434/v1',
    keyPlaceholder: 'ollama',
    sourceUrl: 'https://docs.ollama.com/api/openai-compatibility',
  },
  {
    key: 'lm-studio',
    name: 'LM Studio',
    domain: 'local',
    baseUrl: 'http://localhost:1234/v1',
    keyPlaceholder: 'lm-studio',
    sourceUrl: 'https://lmstudio.ai/docs/developer/openai-compat',
  },
];
