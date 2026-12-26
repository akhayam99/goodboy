export const m269MailOfThisMac = `
ALTER TABLE mail_accounts ADD COLUMN source TEXT NOT NULL DEFAULT 'imap' CHECK (source IN ('imap', 'mac'));
ALTER TABLE mail_accounts ADD COLUMN mac_id TEXT;
`;
