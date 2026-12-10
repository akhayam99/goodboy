import {
  MEETING_REPORT_RISK_LEVELS,
  MEETING_REPORT_SECTION_KINDS,
  type MeetingReportRiskLevel,
  type MeetingReportSection,
  type MeetingReportSectionKind,
} from '@goodboy/types';

type ValueParams = {
  readonly value: unknown;
};

type FieldParams = {
  readonly record: Readonly<Record<string, unknown>>;
  readonly key: string;
};

const sectionRecordOf = ({ value }: ValueParams): Readonly<Record<string, unknown>> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value))
    : null;

const sectionListOf = ({ value }: ValueParams): ReadonlyArray<unknown> | null =>
  Array.isArray(value) ? value : null;

const sectionTextOf = ({ record, key }: FieldParams): string | null => {
  const value = record[key];
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
};

const optionalTextOf = ({ record, key }: FieldParams): string | null | undefined => {
  const value = record[key];
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== 'string') {
    return undefined;
  }
  return value.trim() === '' ? null : value.trim();
};

type ItemsParams<Item> = {
  readonly value: unknown;
  readonly itemOf: (params: ValueParams) => Item | null;
};

const itemsOf = <Item>({ value, itemOf }: ItemsParams<Item>): ReadonlyArray<Item> | null => {
  const list = sectionListOf({ value });
  if (list === null) {
    return null;
  }
  const items: Array<Item> = [];
  for (const entry of list) {
    const item = itemOf({ value: entry });
    if (item === null) {
      return null;
    }
    items.push(item);
  }
  return items;
};

const sectionLineOf = ({ value }: ValueParams): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null;

const riskLevelOf = ({ value }: ValueParams): MeetingReportRiskLevel | null =>
  MEETING_REPORT_RISK_LEVELS.find((level) => level === value) ?? null;

const sectionKindOf = ({ value }: ValueParams): MeetingReportSectionKind | null =>
  MEETING_REPORT_SECTION_KINDS.find((kind) => kind === value) ?? null;

const decisionOf = ({ value }: ValueParams) => {
  const record = sectionRecordOf({ value });
  const text = record === null ? null : sectionTextOf({ record, key: 'text' });
  const owner = record === null ? undefined : optionalTextOf({ record, key: 'owner' });
  const when = record === null ? undefined : optionalTextOf({ record, key: 'when' });
  return text === null || owner === undefined || when === undefined ? null : { text, owner, when };
};

const sectionActionOf = ({ value }: ValueParams) => {
  const record = sectionRecordOf({ value });
  const text = record === null ? null : sectionTextOf({ record, key: 'text' });
  const owner = record === null ? undefined : optionalTextOf({ record, key: 'owner' });
  return text === null || owner === undefined ? null : { text, owner };
};

const sectionOwnerOf = ({ value }: ValueParams) => {
  const record = sectionRecordOf({ value });
  const owner = record === null ? null : sectionTextOf({ record, key: 'owner' });
  const what = record === null ? null : sectionTextOf({ record, key: 'what' });
  const when = record === null ? undefined : optionalTextOf({ record, key: 'when' });
  return owner === null || what === null || when === undefined ? null : { owner, what, when };
};

const blockOf = ({ value }: ValueParams) => {
  const record = sectionRecordOf({ value });
  const heading = record === null ? null : sectionTextOf({ record, key: 'heading' });
  const lines =
    record === null ? null : itemsOf({ value: record['lines'] ?? [], itemOf: sectionLineOf });
  return heading === null || lines === null ? null : { heading, lines };
};

const momentOf = ({ value }: ValueParams) => {
  const record = sectionRecordOf({ value });
  const at = record === null ? null : sectionTextOf({ record, key: 'at' });
  const text = record === null ? null : sectionTextOf({ record, key: 'text' });
  return at === null || text === null ? null : { at, text };
};

const riskOf = ({ value }: ValueParams) => {
  const record = sectionRecordOf({ value });
  const text = record === null ? null : sectionTextOf({ record, key: 'text' });
  const rawLevel = record?.['level'];
  const level = riskLevelOf({ value: rawLevel });
  if (text === null || (rawLevel !== undefined && rawLevel !== null && level === null)) {
    return null;
  }
  return { text, level };
};

type KindParams = {
  readonly kind: MeetingReportSectionKind;
  readonly record: Readonly<Record<string, unknown>>;
};

const sectionOfKind = ({ kind, record }: KindParams): MeetingReportSection | null => {
  const items = record['items'] ?? [];
  switch (kind) {
    case 'summary': {
      const text = sectionTextOf({ record, key: 'text' });
      return text === null ? null : { kind, text };
    }
    case 'decisions': {
      const parsed = itemsOf({ value: items, itemOf: decisionOf });
      return parsed === null ? null : { kind, items: parsed };
    }
    case 'actions': {
      const parsed = itemsOf({ value: items, itemOf: sectionActionOf });
      return parsed === null ? null : { kind, items: parsed };
    }
    case 'owners': {
      const parsed = itemsOf({ value: items, itemOf: sectionOwnerOf });
      return parsed === null ? null : { kind, items: parsed };
    }
    case 'open_questions': {
      const parsed = itemsOf({ value: items, itemOf: sectionLineOf });
      return parsed === null ? null : { kind, items: parsed };
    }
    case 'client_update': {
      const parsed = itemsOf({ value: record['blocks'] ?? [], itemOf: blockOf });
      return parsed === null ? null : { kind, blocks: parsed };
    }
    case 'timeline': {
      const parsed = itemsOf({ value: items, itemOf: momentOf });
      return parsed === null ? null : { kind, items: parsed };
    }
    case 'risks': {
      const parsed = itemsOf({ value: items, itemOf: riskOf });
      return parsed === null ? null : { kind, items: parsed };
    }
    default: {
      const exhaustive: never = kind;
      throw new Error(`unknown report section: ${String(exhaustive)}`);
    }
  }
};

export const reportSectionsOf = ({
  value,
}: ValueParams): ReadonlyArray<MeetingReportSection> | null => {
  const list = sectionListOf({ value });
  if (list === null) {
    return null;
  }
  const sections: Array<MeetingReportSection> = [];
  for (const entry of list) {
    const record = sectionRecordOf({ value: entry });
    if (record === null) {
      return null;
    }
    const kind = sectionKindOf({ value: record['kind'] });
    if (kind === null) {
      continue;
    }
    const section = sectionOfKind({ kind, record });
    if (section === null) {
      return null;
    }
    sections.push(section);
  }
  return sections.length === 0 ? null : sections;
};
