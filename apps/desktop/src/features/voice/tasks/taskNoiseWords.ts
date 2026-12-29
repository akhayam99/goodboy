export const TASK_NOISE_WORDS: ReadonlySet<string> = new Set([
  ...['a', 'an', 'the', 'of', 'to', 'for', 'on', 'in', 'at', 'with', 'and', 'or', 'about', 'from'],
  ...['is', 'are', 'there', 'any', 'some', 'that', 'this', 'my', 'our', 'new', 'latest', 'last'],
  ...['il', 'lo', 'la', 'i', 'gli', 'le', 'l', 'un', 'uno', 'una', 'e', 'o', 'che', 'ci', 'sono'],
  ...['di', 'del', 'dello', 'della', 'dell', 'dei', 'degli', 'delle', 'al', 'allo', 'alla', 'all'],
  ...['ai', 'agli', 'alle', 'da', 'dal', 'dalla', 'dall', 'su', 'sul', 'sullo', 'sulla', 'sull'],
  ...['sui', 'sugli', 'sulle', 'nel', 'nello', 'nella', 'nell', 'nei', 'nelle', 'con', 'per'],
  ...['qualche', 'nuovo', 'nuova', 'nuovi', 'nuove', 'ultimo', 'ultima', 'ultimi', 'ultime'],
  ...['error', 'errors', 'errore', 'errori', 'exception', 'exceptions', 'eccezione', 'eccezioni'],
  ...['issue', 'issues', 'task', 'tasks', 'ticket', 'tickets', 'bug', 'bugs', 'compito', 'compiti'],
  ...['problem', 'problems', 'problema', 'problemi'],
  ...['sentry', 'linear', 'jira', 'github', 'gitlab', 'bitbucket'],
]);
