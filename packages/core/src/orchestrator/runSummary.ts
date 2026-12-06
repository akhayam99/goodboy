import type { AgentRole } from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';
import { isAgentRole } from '../roles';
export type StructuredRunSummary = {
  readonly kind: 'structured';
  readonly done: ReadonlyArray<string>;
  readonly left: ReadonlyArray<string>;
  readonly leftRoles: Readonly<Partial<Record<string, AgentRole>>>;
};

type LeftEntry = {
  readonly text: string;
  readonly role: AgentRole | null;
};

const stringList = (value: unknown): ReadonlyArray<string> =>
  Array.isArray(value)
    ? value
        .map((entry) => (typeof entry === 'string' ? entry.trim() : ''))
        .filter((entry) => entry !== '')
    : [];

type ValueParams = {
  readonly value: unknown;
};

const leftEntryOf = ({ value }: ValueParams): LeftEntry | null => {
  if (typeof value === 'string') {
    const text = value.trim();
    return text === '' ? null : { text, role: null };
  }
  if (!isRecord(value)) {
    return null;
  }
  const text = typeof value['text'] === 'string' ? value['text'].trim() : '';
  if (text === '') {
    return null;
  }
  const role = typeof value['role'] === 'string' ? value['role'].trim().toLowerCase() : '';
  return { text, role: isAgentRole(role) ? role : null };
};

const leftEntries = ({ value }: ValueParams): ReadonlyArray<LeftEntry> =>
  Array.isArray(value)
    ? value.flatMap((entry: unknown) => {
        const parsed = leftEntryOf({ value: entry });
        return parsed === null ? [] : [parsed];
      })
    : [];

export const structuredRunSummary = (value: unknown): StructuredRunSummary | null => {
  if (!isRecord(value)) {
    return null;
  }
  if (!Array.isArray(value['done']) && !Array.isArray(value['left'])) {
    return null;
  }
  const left = leftEntries({ value: value['left'] });
  const leftRoles: Partial<Record<string, AgentRole>> = {};
  for (const entry of left) {
    if (entry.role !== null) {
      leftRoles[entry.text] = entry.role;
    }
  }
  return {
    kind: 'structured',
    done: stringList(value['done']),
    left: left.map((entry) => entry.text),
    leftRoles,
  };
};

export const parseRunSummaryText = (text: string): StructuredRunSummary | null => {
  if (!text.startsWith('{')) {
    return null;
  }
  try {
    return structuredRunSummary(JSON.parse(text));
  } catch {
    return null;
  }
};
