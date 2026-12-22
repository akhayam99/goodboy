import type { ModelCatalogs } from '@goodboy/types';
import { ANTHROPIC_CATALOG } from './claude/catalog';
import { CODEX_CATALOG } from './codex/catalog';
import { COPILOT_CATALOG } from './copilot/catalog';
import { GEMINI_CATALOG } from './gemini/catalog';
import { readCursorCatalog, readOpencodeCatalog } from './live/liveCatalog';
import { MOONSHOT_CATALOG } from './moonshot/catalog';
import { OPENROUTER_CATALOG } from './openrouter/catalog';
import { readCustomCatalog } from './custom/customCatalog';
import { readAcpCatalog } from './acp/acpCatalog';

export const MODEL_CATALOGS = {
  anthropic: ANTHROPIC_CATALOG,
  get cursor() {
    return readCursorCatalog();
  },
  codex: CODEX_CATALOG,
  gemini: GEMINI_CATALOG,
  copilot: COPILOT_CATALOG,
  get opencode() {
    return readOpencodeCatalog();
  },
  openrouter: OPENROUTER_CATALOG,
  moonshot: MOONSHOT_CATALOG,
  get custom() {
    return readCustomCatalog();
  },
  get acp() {
    return readAcpCatalog();
  },
} satisfies ModelCatalogs;
