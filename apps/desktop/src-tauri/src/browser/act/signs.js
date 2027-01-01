const MONEY = [
  'total',
  'totals',
  'subtotal',
  'payment',
  'payments',
  'card',
  'cards',
  'order',
  'orders',
  'invoice',
  'invoices',
  'plan',
  'plans',
  'subscription',
  'subscriptions',
  'billing',
  'trial',
  'amount',
  'amounts',
  'transfer',
  'transfers',
  'recipient',
  'recipients',
  'iban',
  'totale',
  'pagamento',
  'pagamenti',
  'carta',
  'carte',
  'ordine',
  'ordini',
  'fattura',
  'fatture',
  'piano',
  'piani',
  'abbonamento',
  'abbonamenti',
  'fatturazione',
  'prova gratuita',
  'periodo di prova',
  'importo',
  'importi',
  'bonifico',
  'trasferimento',
  'destinatario',
  'beneficiario',
  'gesamt',
  'gesamtbetrag',
  'gesamtsumme',
  'summe',
  'zwischensumme',
  'zahlung',
  'zahlungen',
  'karte',
  'kreditkarte',
  'bestellung',
  'bestellungen',
  'auftrag',
  'rechnung',
  'rechnungen',
  'tarif',
  'abo',
  'abonnement',
  'abonnements',
  'abrechnung',
  'testphase',
  'probezeitraum',
  'betrag',
  'uberweisung',
  'empfanger',
  'paiement',
  'paiements',
  'commande',
  'commandes',
  'facture',
  'factures',
  'forfait',
  'facturation',
  'essai gratuit',
  'periode d essai',
  'montant',
  'virement',
  'transfert',
  'destinataire',
  'beneficiaire',
  'pago',
  'pagos',
  'tarjeta',
  'tarjetas',
  'pedido',
  'pedidos',
  'orden',
  'factura',
  'facturas',
  'planes',
  'suscripcion',
  'suscripciones',
  'facturacion',
  'prueba gratuita',
  'prueba gratis',
  'periodo de prueba',
  'importe',
  'monto',
  'transferencia',
  'pagamentos',
  'cartao',
  'cartoes',
  'fatura',
  'faturas',
  'plano',
  'planos',
  'assinatura',
  'assinaturas',
  'faturamento',
  'cobranca',
  'teste gratis',
  'teste gratuito',
  'periodo de teste',
  'montante',
  'quantia',
];

const ACCESS = [
  'access',
  'permission',
  'permissions',
  'account',
  'accounts',
  'accesso',
  'accessi',
  'permesso',
  'permessi',
  'conto',
  'conti',
  'zugriff',
  'zugang',
  'berechtigung',
  'berechtigungen',
  'konto',
  'konten',
  'acces',
  'autorisation',
  'autorisations',
  'compte',
  'comptes',
  'acceso',
  'accesos',
  'permiso',
  'permisos',
  'cuenta',
  'cuentas',
  'acesso',
  'acessos',
  'permissao',
  'permissoes',
  'conta',
  'contas',
];

const PLAIN_PHRASES = [
  'in order to',
  'sort order',
  'order by',
  'floor plan',
  'floor plans',
  'lesson plan',
  'lesson plans',
  'wheelchair access',
  'business card',
  'business cards',
  'piano terra',
  'primo piano',
  'plan du site',
  'carte de visite',
  'cartes de visite',
  'tarjeta de visita',
  'tener en cuenta',
  'cartao de visita',
  'levar em conta',
];

const COINS =
  'EUR|USD|GBP|CHF|SEK|NOK|DKK|PLN|CZK|HUF|RON|BRL|JPY|CNY|INR|AUD|NZD|MXN|ARS|eur|usd|gbp|chf|Rs|kr';
const COIN_WORDS =
  'CAD|TRY|[Ee]uros?|[Dd]ollars?|[Dd]ollar[oi]|[Pp]ounds?|[Ss]terline|[Ff]ranchi|[Ff]ranken|[Ff]rancs?|[Pp]esos?|[Rr]eais|[Kk]ronen|cents?|centesimi|centimes|centavos|zł';
const NUMBER = "\\p{N}[\\p{N}.,']{0,20}";
const AMOUNT = new RegExp(
  [
    `\\p{Sc}\\s?${NUMBER}`,
    `${NUMBER}(?:\\s?[-\\u2013]{1,2})?\\s?\\p{Sc}`,
    `(?<before>^|[^\\p{L}\\p{N}])(?:${COINS})\\.?\\s?${NUMBER}`,
    `${NUMBER}\\s?(?:${COINS}|${COIN_WORDS})(?![\\p{L}\\p{N}])`,
  ].join('|'),
  'gu',
);

const byFirstWord = (phrases) => {
  const found = new Map();
  for (const phrase of phrases) {
    const words = phrase.split(' ');
    found.set(words[0], [...(found.get(words[0]) ?? []), words]);
  }
  return found;
};

const [MONEY_WORDS, ACCESS_WORDS, PLAIN_WORDS] = [MONEY, ACCESS, PLAIN_PHRASES].map(byFirstWord);

const lengthAt = (tokens, at, table) =>
  Math.max(
    0,
    ...(table.get(tokens[at]) ?? [])
      .filter((words) => words.every((word, i) => tokens[at + i] === word))
      .map((words) => words.length),
  );

const withoutPlain = (tokens) => {
  const kept = [...tokens];
  tokens.forEach((_, at) => kept.fill('', at, at + lengthAt(tokens, at, PLAIN_WORDS)));
  return kept;
};

const MAX_QUOTE = 80;

const quoteAround = (line, from, to) => {
  if (line.length <= MAX_QUOTE) return line;
  const room = Math.max(0, MAX_QUOTE - (to - from));
  const start = Math.max(0, from - Math.floor(room / 2));
  return line.slice(start, start + MAX_QUOTE).trim();
};

const wordSignOf = (line, table) => {
  const tokens = withoutPlain(tokensOf(line));
  const at = tokens.findIndex((_, i) => lengthAt(tokens, i, table) > 0);
  if (at === -1) return null;
  const place = plainOf(line).toLowerCase().indexOf(tokens[at]);
  return { line, quote: quoteAround(line, Math.max(0, place), place + tokens[at].length) };
};

const amountSignsOf = (lines) => {
  const starts = [];
  let size = 0;
  for (const line of lines) {
    starts.push(size);
    size += line.length + 1;
  }
  let at = 0;
  return [...lines.join('\n').matchAll(AMOUNT)].map((match) => {
    const from = match.index + (match.groups?.before?.length ?? 0);
    const to = match.index + match[0].length;
    while (at + 1 < lines.length && starts[at + 1] <= from) at += 1;
    let last = at;
    while (last + 1 < lines.length && starts[last + 1] < to) last += 1;
    const line = last === at ? lines[at] : lines.slice(at, last + 1).join(' ');
    const amount = match[0].trim();
    const title = line === amount && at > 0 ? `${lines[at - 1]} ` : '';
    const isShort = title.length + line.length <= MAX_QUOTE;
    const quote = quoteAround(line, from - starts[at], to - starts[at]);
    return { line, quote: isShort ? `${title}${line}` : quote };
  });
};

const signsOf = (lines) => {
  const amounts = amountSignsOf(lines);
  const [money, access] = [MONEY_WORDS, ACCESS_WORDS].map((table) =>
    lines.map((line) => wordSignOf(line, table)).filter(Boolean),
  );
  return { money: [...amounts, ...money], access };
};
