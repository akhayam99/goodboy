// @vitest-environment happy-dom

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import type { ReportArtifact, SessionId } from '@goodboy/types';
import { ArtifactDocument } from './index';

const SHEET_PATH = 'src/features/artifacts/components/ArtifactDocument/artifactDocument.css';

const SHEET_CSS = readFileSync(resolve(process.cwd(), SHEET_PATH), 'utf8');

const report = {
  id: 'report-1',
  sessionId: 'session-1' as SessionId,
  agentId: 'agent-1',
  workflowRunId: null,
  kind: 'report' as const,
  schemaVersion: 1,
  title: 'Rounding drift in ledger-core postings',
  sourceFormat: 'markdown' as const,
  sourceText: [
    '<<summary>>',
    'the drift comes from per line rounding.',
    '<</summary>>',
    '',
    '## What shipped',
    '',
    'one rounding per batch.',
    '',
    '| id | note |',
    '| --- | --- |',
    '| s1 | payments-api |',
    '| s2 | ledger-core |',
    '',
    '## Checks',
    '',
    'text',
    '',
    '## Risk',
    '',
    'text',
  ].join('\n'),
  metadata: { reportType: 'session-summary' as const },
  status: 'active' as const,
  revision: 2,
  sourceTurnId: null,
  createdAt: new Date(2026, 8, 15, 10).toISOString(),
  updatedAt: new Date(2026, 8, 15, 10).toISOString(),
} as unknown as ReportArtifact;

const sheetStyle = document.createElement('style');

beforeAll(() => {
  document.head.append(sheetStyle);
  sheetStyle.textContent = SHEET_CSS;
});

afterAll(() => {
  sheetStyle.remove();
});

afterEach(cleanup);

const renderSheet = (): HTMLElement => {
  const { container } = render(
    <div className="print-sheet" data-medium="screen">
      <ArtifactDocument artifact={report} medium="screen" />
    </div>,
  );
  return container;
};

type DeclaredParams = {
  readonly selector: string;
  readonly property: string;
};

const declared = ({ selector, property }: DeclaredParams): string => {
  const rules = Array.from(sheetStyle.sheet?.cssRules ?? []);
  const match = rules.find((rule) => (rule as CSSStyleRule).selectorText === selector);
  return (match as CSSStyleRule | undefined)?.style.getPropertyValue(property) ?? '';
};

type CssBlock = {
  readonly selector: string;
  readonly declarations: Readonly<Record<string, string>>;
  readonly children: ReadonlyArray<CssBlock>;
};

const parseBlock = (text: string, selector: string, start: number): [CssBlock, number] => {
  const declarations: Record<string, string> = {};
  const children: CssBlock[] = [];
  let head = '';
  let index = start;
  while (index < text.length) {
    const char = text[index] as string;
    index += 1;
    if (char === '}') {
      break;
    }
    if (char === '{') {
      const [child, next] = parseBlock(text, head.trim().replace(/\s+/g, ' '), index);
      children.push(child);
      head = '';
      index = next;
      continue;
    }
    if (char === ';') {
      const at = head.indexOf(':');
      declarations[head.slice(0, at).trim()] = head.slice(at + 1).trim();
      head = '';
      continue;
    }
    head += char;
  }
  return [{ selector, declarations, children }, index];
};

const SHEET_TREE = (parseBlock(SHEET_CSS, '', 0)[0] as CssBlock).children;

const childNamed = (parent: { readonly children: ReadonlyArray<CssBlock> }, selector: string) => {
  const found = parent.children.find((child) => child.selector === selector);
  if (found === undefined) {
    throw new Error(`artifactDocument.css has no ${selector} block`);
  }
  return found;
};

const printBlock = (): CssBlock => ({
  selector: '@media print',
  declarations: {},
  children: SHEET_TREE.filter((block) => block.selector === '@media print').flatMap(
    (block) => block.children,
  ),
});

const screenSelectors = (): ReadonlyArray<string> =>
  SHEET_TREE.filter((block) => block.selector !== '@media print').flatMap(
    function collect(block): ReadonlyArray<string> {
      return [block.selector, ...block.children.flatMap(collect)];
    },
  );

describe('artifactDocument.css', () => {
  it('reads Inter from the global face, never its own face or a runtime style tag', () => {
    const { container } = render(
      <div className="print-sheet" data-medium="screen">
        <ArtifactDocument artifact={report} medium="screen" />
      </div>,
    );
    expect(container.querySelectorAll('style')).toHaveLength(0);
    expect(container.querySelectorAll('[style]')).toHaveLength(0);
    expect(SHEET_CSS).not.toContain('@font-face');
    expect(SHEET_CSS).toContain("font-family: 'Inter', var(--font-sans);");
  });

  it('leaves the title to the pane head on screen and prints it once in the file', () => {
    const screenView = renderSheet();
    expect(screenView.textContent).not.toContain(report.title);
    expect(screenView.querySelectorAll('.print-title')).toHaveLength(0);
    cleanup();

    const { container } = render(
      <div className="print-sheet" data-medium="file">
        <ArtifactDocument artifact={report} medium="file" />
      </div>,
    );
    expect(container.querySelectorAll('.print-title')).toHaveLength(1);
    expect(container.textContent?.split(report.title)).toHaveLength(2);
  });

  it('says kind, date, version and author on one line, never a workspace slug or an id', () => {
    const { container } = render(
      <ArtifactDocument artifact={report} medium="screen" author="Implementer" />,
    );
    const eyebrow = container.querySelector('.print-eyebrow')?.textContent ?? '';

    expect(eyebrow).toBe('Session summary · Sep 15, 2026 · v2 · Implementer');
    expect(eyebrow).not.toMatch(/[A-Za-z0-9]+-[0-9A-F]{8}/i);
    expect(eyebrow).not.toContain('harborline');
  });

  it('numbers every h2 section with a css counter, never a hardcoded digit', () => {
    const headings = Array.from(renderSheet().querySelectorAll('.print-body h2'));

    expect(headings).toHaveLength(3);
    for (const heading of headings) {
      expect(getComputedStyle(heading).counterIncrement).toBe('gb-section');
      expect(heading.textContent).not.toMatch(/^\d/);
    }
    expect(
      getComputedStyle(renderSheet().querySelector('.print-document') as Element).counterReset,
    ).toBe('gb-section');
  });

  it('repeats the table header and bands rows in the file, and leaves the screen table alone', () => {
    const { container } = render(
      <div className="print-sheet" data-medium="file">
        <ArtifactDocument artifact={report} medium="file" />
      </div>,
    );
    const head = container.querySelector('.print-body thead') as Element;
    const rows = Array.from(container.querySelectorAll('.print-body tbody tr'));
    const cell = container.querySelector('.print-body tbody td') as Element;

    expect(head.tagName).toBe('THEAD');
    expect(SHEET_CSS).toMatch(/\.print-body thead \{[^}]*display: table-header-group;/);
    expect(rows).toHaveLength(2);
    const banded = ".print-sheet[data-medium='file'] .print-body tbody tr:nth-child(even)";
    expect(rows[1]?.matches(banded)).toBe(true);
    expect(rows[0]?.matches(banded)).toBe(false);
    expect(declared({ selector: banded, property: 'background' })).toBe('var(--print-wash)');
    expect(getComputedStyle(cell).borderBottomWidth).toBe('0px');
    cleanup();
    expect(
      renderSheet().querySelector('.print-body tbody tr:nth-child(even)')?.matches(banded),
    ).toBe(false);
  });

  it('draws no footer title, the printed margin carries only the page counter', () => {
    const container = renderSheet();
    const margins = childNamed(printBlock(), '@page');
    const right = childNamed(margins, '@bottom-right');

    expect(container.querySelector('.print-footer-title')).toBeNull();
    expect(SHEET_CSS).not.toContain('print-footer-title');
    expect(margins.children.map((block) => block.selector)).toEqual(['@bottom-right']);
    expect(right.declarations.content).toBe("'Page ' counter(page) ' of ' counter(pages)");
    expect(screenSelectors()).not.toContain('@bottom-right');
  });

  it('keeps hyphens tight, because only numeric cells ask for tabular figures', () => {
    const root = SHEET_TREE.find((block) => block.selector === '.print-sheet');

    expect(root?.declarations['font-variant-numeric']).toBe('normal');
    expect(root?.declarations['font-feature-settings']).toBeUndefined();
    for (const block of SHEET_TREE.flatMap(function flatten(item): ReadonlyArray<CssBlock> {
      return [item, ...item.children.flatMap(flatten)];
    })) {
      if (block.declarations['font-variant-numeric'] === 'tabular-nums') {
        expect(block.selector).toMatch(
          /print-contents-number|li::before|td$|metric-value|timeline-entry|@bottom-right/,
        );
      }
    }
    const prose = renderSheet().querySelector('.print-body');
    expect(prose).not.toBeNull();
    expect(prose === null ? '' : getComputedStyle(prose).fontVariantNumeric).not.toBe(
      'tabular-nums',
    );
  });

  it('pins the A4 paper and lets the page margin alone set the text block', () => {
    expect(SHEET_CSS).toMatch(/@page \{[^@]*size: A4;/);
    expect(SHEET_CSS).toContain('size: A4 landscape');
    expect(SHEET_CSS).toMatch(/@media print \{\s*\.print-sheet \{[^}]*max-width: none;/);
  });

  it('scales screen and file the same, and shrinks for paper under one set of tokens', () => {
    expect(SHEET_CSS).toMatch(/--print-title-size: 28px;/);
    expect(SHEET_CSS).toMatch(/--print-body-size: 15px;/);
    expect(SHEET_CSS).toMatch(/--print-lead-size: 15px;/);
    expect(SHEET_CSS).toMatch(/--print-metric-size: 18px;/);
    expect(SHEET_CSS).toMatch(/@media print \{\s*\.print-sheet \{[^}]*--print-title-size: 22pt;/);
    expect(SHEET_CSS).toMatch(/--print-body-size: 10pt;/);
    expect(SHEET_CSS).toMatch(/font-variant-numeric: tabular-nums;/);
  });

  it('drops the padding of the saved file on paper', () => {
    const file = childNamed(printBlock(), ".print-sheet[data-medium='file']");

    expect(file.declarations.padding).toBe('0');
    expect(file.declarations['max-width']).toBe('none');
  });

  it('writes no label in capitals and spaces no letters apart', () => {
    expect(SHEET_CSS).not.toContain('uppercase');
    expect(SHEET_CSS).not.toMatch(/letter-spacing: 0\.\d+em/);
  });

  it('takes every colour from a token, so the sheet follows the theme', () => {
    expect(SHEET_CSS).toMatch(/--print-ink: var\(--color-foreground\);/);
    expect(SHEET_CSS).toMatch(/--print-accent: var\(--color-primary\);/);
    expect(SHEET_CSS).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  it('styles the compare and bars kit blocks only inside the document sheet', () => {
    expect(SHEET_CSS).toMatch(/\[data-block='compare'\] \{[^}]*display: grid;/);
    expect(SHEET_CSS).toMatch(/\[data-block='bar-fill'\] \{[^}]*fill: var\(--print-accent\);/);
    expect(SHEET_CSS).toMatch(/\[data-block='bar-track'\] \{[^}]*fill: var\(--print-wash\);/);
  });

  it('renders a facts grid two columns wide once there are enough entries', () => {
    expect(SHEET_CSS).toMatch(
      /\[data-block='facts'\]:has\(> dt:nth-child\(9\)\) \{[^}]*columns: 2;/,
    );
  });
});
