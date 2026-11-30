import { fileURLToPath } from 'node:url';

export const squashHeaderOf = ({ title, number }) => `${title} (#${number})`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [title, number] = process.argv.slice(2);
  if (title === undefined || title === '' || !/^[1-9][0-9]*$/.test(number ?? '')) {
    console.error('usage: node scripts/pr-header.mjs <title> <number>');
    process.exit(1);
  }
  console.log(squashHeaderOf({ title, number }));
}
