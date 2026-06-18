// SMTP configuration shared between client (settings UI) and server (API route).

export interface MailConfig {
  host: string;
  port: number;
  username: string;
  password: string;
  encryption: 'none' | 'tls' | 'ssl';
  fromAddress: string;
  fromName: string;        // Display name (Arabic) — will be MIME-encoded
  fromNameAscii?: string;  // ASCII display name (e.g., "IKC College") — used to avoid spam flags
  replyTo?: string;        // Optional Reply-To address
}

export const DEFAULT_MAIL_CONFIG: MailConfig = {
  host: '',
  port: 587,
  username: '',
  password: '',
  encryption: 'tls',
  fromAddress: '',
  fromName: 'كلية الإمام الكاظم',
  fromNameAscii: 'IKC - Imam Al-Kadhum College',
  replyTo: '',
};

// NOTE: The SMTP config is stored server-side in the database (see the `Setting`
// table + getMailConfigAction/saveMailConfigAction). It is loaded into the admin
// store on login so it is shared across all browsers — it is NOT kept in
// localStorage anymore (which only lived in a single browser).

export function isMailConfigured(cfg: MailConfig): boolean {
  return !!(cfg.host && cfg.port && cfg.username && cfg.password && cfg.fromAddress);
}

// Convert a Laravel-style .env string into MailConfig (parses MAIL_HOST, etc.)
export function parseDotEnv(envText: string): Partial<MailConfig> {
  const out: Partial<MailConfig> = {};
  envText.split(/\r?\n/).forEach((line) => {
    const m = line.match(/^\s*([A-Z_][A-Z_0-9]*)\s*=\s*(.+?)\s*$/);
    if (!m) return;
    const key = m[1];
    let val = m[2].trim();
    // Strip surrounding quotes
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    switch (key) {
      case 'MAIL_HOST':         out.host = val; break;
      case 'MAIL_PORT':         out.port = Number(val) || 587; break;
      case 'MAIL_USERNAME':     out.username = val; break;
      case 'MAIL_PASSWORD':     out.password = val; break;
      case 'MAIL_ENCRYPTION':
        out.encryption = val === 'ssl' ? 'ssl' : val === 'tls' ? 'tls' : 'none';
        break;
      case 'MAIL_FROM_ADDRESS':    out.fromAddress = val; break;
      case 'MAIL_FROM_NAME':       out.fromName = val.replace(/\$\{?APP_NAME\}?/g, 'كلية الإمام الكاظم'); break;
      case 'MAIL_FROM_NAME_ASCII': out.fromNameAscii = val; break;
      case 'MAIL_REPLY_TO':        out.replyTo = val; break;
    }
  });
  return out;
}
