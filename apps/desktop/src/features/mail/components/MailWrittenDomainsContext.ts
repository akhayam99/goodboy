import { createContext } from 'react';

export const MailWrittenDomainsContext = createContext<ReadonlySet<string>>(new Set());
