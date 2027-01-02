import { fileURLToPath } from 'node:url';

const MAX_EAST_HOURS = 14;
const HOURS_PER_DAY = 24;
const LOCAL_HOUR_BY_NAME = { 'before-midnight': 23, 'after-midnight': 0 };

export const offsetHoursFor = ({ utcHour, localHour }) => {
  const east = (localHour - utcHour + HOURS_PER_DAY) % HOURS_PER_DAY;
  return east > MAX_EAST_HOURS ? east - HOURS_PER_DAY : east;
};

export const posixZoneFor = ({ offsetHours }) =>
  offsetHours >= 0 ? `XXX-${offsetHours}` : `XXX+${-offsetHours}`;

export const timeZoneFor = ({ name, utcHour }) => {
  const localHour = LOCAL_HOUR_BY_NAME[name];
  if (localHour === undefined) {
    return name;
  }
  return posixZoneFor({ offsetHours: offsetHoursFor({ utcHour, localHour }) });
};

const AHEAD_OF_UTC = 'Pacific/Kiritimati';
const BEHIND_UTC = 'Pacific/Pago_Pago';
const SHARDS_FOR_THREE_ZONES = 3;

export const zoneOfShard = ({ shard }) => {
  const [index, count] = shard.split('/').map(Number);
  if (count < SHARDS_FOR_THREE_ZONES) {
    return AHEAD_OF_UTC;
  }
  if (index === count) {
    return BEHIND_UTC;
  }
  return index === count - 1 ? 'UTC' : AHEAD_OF_UTC;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [name, shard] = process.argv.slice(2);
  if (name === '--shard' && /^\d+\/\d+$/.test(shard ?? '')) {
    console.log(zoneOfShard({ shard }));
    process.exit(0);
  }
  if (name === undefined || name === '' || name === '--shard') {
    console.error(
      'usage: node scripts/test-time-zone.mjs <zone | before-midnight | after-midnight | --shard 1/12>',
    );
    process.exit(1);
  }
  console.log(timeZoneFor({ name, utcHour: new Date().getUTCHours() }));
}
