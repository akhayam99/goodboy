const MONEY =
  'eur euro euros euri usd dollar dollars dollaro dollari dólares gbp pound pounds sterlina sterline chf franchi francs franken yen jpy cent cents centesimo centesimi centimes';
const OTHER_MONEY =
  'aed ars aud bgn brl cad clp cny czk dkk egp hkd huf idr ils inr krw mxn myr ngn nok nzd pkr pln rmb rub sar sek sgd thb twd uah vnd zar kr kč zł zloty złoty lira lire peso pesos rupee rupees rupie krona kronor krone kroner yuan forint';
const SHARE =
  'percent percento pct percentage percentuale puntipercentuali permille bp bps basispoints porcentaje porciento pourcent prozent';
const SIZE =
  'k m b mila mille thousand mln mld million millions milione milioni miliardi miliardo billion billions mil millones millionen tausend';
const TIME =
  'ms s sec secs second seconds secondo secondi min mins minute minutes minuto minuti h hr hrs hour hours ora ore d day days giorno giorni week weeks settimana settimane month months mese mesi year years anno anni segundos minutos hora horas día días semanas meses años secondes heure heures jour jours semaine semaines mois ans sekunden minuten stunde stunden tag tage wochen monate jahre';
const MEASURE =
  'bit bits byte bytes kb mb gb tb kib mib gib px pt mm cm km g kg mg l ml w kw kwh v hz khz mhz ghz gradi degrees';

export const COUNT_UNITS: ReadonlySet<string> = new Set(
  [MONEY, OTHER_MONEY, SHARE, SIZE, TIME, MEASURE].join(' ').split(' '),
);
