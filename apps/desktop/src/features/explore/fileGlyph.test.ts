// @vitest-environment node
import {
  File,
  FileArchive,
  FileCode,
  FileImage,
  FileJson,
  FileLock,
  FileSpreadsheet,
  FileText,
  type IconGlyph,
} from '@goodboy/ui/icons';
import { describe, expect, it } from 'vitest';
import { fileGlyphOf } from './fileGlyph';

const CASES: ReadonlyArray<readonly [string, IconGlyph]> = [
  ['rounding.ts', FileCode],
  ['Dockerfile', FileCode],
  ['package.json', FileJson],
  ['README.md', FileText],
  ['brief.PDF', FileText],
  ['hero.png', FileImage],
  ['settlement-batches.csv', FileSpreadsheet],
  ['pnpm.lock', FileLock],
  ['.env', FileLock],
  ['.env.production', FileLock],
  ['backup.zip', FileArchive],
  ['LICENSE', File],
  ['archive.unknownext', File],
  ['trailing.', File],
  ['', File],
];

describe('fileGlyphOf', () => {
  it.each(CASES)('%s gets its own glyph', (name, icon) => {
    expect(fileGlyphOf({ name })).toBe(icon);
  });

  it('reads the extension case-insensitively and only after the last dot', () => {
    expect(fileGlyphOf({ name: 'Report.Final.XLSX' })).toBe(FileSpreadsheet);
    expect(fileGlyphOf({ name: 'archive.tar.gz' })).toBe(FileArchive);
  });
});
