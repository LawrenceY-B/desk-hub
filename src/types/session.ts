export interface SessionRecord {
  tokenHash: string;
  expiresAt: Date;
}

export interface NewSession {
  token: string;
  expiresAt: Date;
}
