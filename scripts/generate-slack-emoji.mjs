import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slackEmojiNamesOf } from './lib/slackEmojiNamesOf.mjs';

const REPOSITORY_DIRECTORY = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TABLE_PATH = resolve(
  REPOSITORY_DIRECTORY,
  'apps/desktop/src/features/integrations/slack/slackEmoji.generated.json',
);

const [sourcePath] = process.argv.slice(2);
if (sourcePath === undefined) {
  console.error('usage: node scripts/generate-slack-emoji.mjs <emoji.json of emoji-datasource>');
  process.exit(1);
}

const names = slackEmojiNamesOf({ entries: JSON.parse(readFileSync(sourcePath, 'utf8')) });
writeFileSync(TABLE_PATH, `${JSON.stringify(names, null, 2)}\n`);
console.log(`${Object.keys(names).length} emoji names written`);
