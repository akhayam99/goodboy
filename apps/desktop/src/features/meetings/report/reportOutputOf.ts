import { extractAuxOutput } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import type { ReportAction, ReportOutput } from './reportTypes';

import { REPORT_COPY } from './reportCopy';
import { reportLegacyOf } from './reportLegacyOf';
import { reportSectionsFromLegacy } from './reportSectionsFromLegacy';
import { reportSectionsOf } from './reportSectionsOf';

type Params = {
  readonly providerId: ProviderId;
  readonly stdout: string;
};

type ValueParams = {
  readonly value: unknown;
};

const replyObjectOf = ({ value }: ValueParams): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value))
    : null;

const textsOf = ({ value }: ValueParams): ReadonlyArray<string> | null => {
  if (!Array.isArray(value)) {
    return null;
  }
  const items: ReadonlyArray<unknown> = value;
  if (!items.every((item) => typeof item === 'string')) {
    return null;
  }
  return items.flatMap((item) =>
    typeof item === 'string' && item.trim() !== '' ? [item.trim()] : [],
  );
};

const actionsOf = ({ value }: ValueParams): ReadonlyArray<ReportAction> | null => {
  if (!Array.isArray(value)) {
    return null;
  }
  const items: ReadonlyArray<unknown> = value;
  const actions: Array<ReportAction> = [];
  for (const item of items) {
    const record = replyObjectOf({ value: item });
    const text = record?.['text'];
    const owner = record?.['owner'];
    if (typeof text !== 'string') {
      return null;
    }
    if (owner !== undefined && owner !== null && typeof owner !== 'string') {
      return null;
    }
    if (text.trim() !== '') {
      actions.push({
        text: text.trim(),
        owner: typeof owner === 'string' && owner.trim() !== '' ? owner.trim() : null,
      });
    }
  }
  return actions;
};

type TextParams = {
  readonly text: string;
};

const objectTextOf = ({ text }: TextParams): string | null => {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  return start === -1 || end <= start ? null : text.slice(start, end + 1);
};

export const reportOutputOf = ({ providerId, stdout }: Params): ReportOutput => {
  const extracted = extractAuxOutput({ providerId, stdout });
  if (extracted.isError) {
    throw new Error(extracted.errorMessage ?? 'The provider returned an error.');
  }
  const objectText = objectTextOf({ text: extracted.text });
  if (objectText === null) {
    throw new Error(REPORT_COPY.invalidLine);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(objectText);
  } catch {
    throw new Error(REPORT_COPY.invalidLine);
  }
  const record = replyObjectOf({ value: parsed });
  if (record !== null && record['sections'] !== undefined) {
    const sections = reportSectionsOf({ value: record['sections'] });
    if (sections === null) {
      throw new Error(REPORT_COPY.invalidLine);
    }
    return { ...reportLegacyOf({ sections }), sections };
  }
  const summary = record?.['summary'];
  const decisions = textsOf({ value: record?.['decisions'] ?? [] });
  const actions = actionsOf({ value: record?.['actions'] ?? [] });
  if (
    typeof summary !== 'string' ||
    summary.trim() === '' ||
    decisions === null ||
    actions === null
  ) {
    throw new Error(REPORT_COPY.invalidLine);
  }
  const legacy = { summary: summary.trim(), decisions, actions };
  return { ...legacy, sections: reportSectionsFromLegacy(legacy) };
};
