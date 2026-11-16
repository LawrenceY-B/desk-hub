import { model, Schema } from 'mongoose';
import type { SessionRecord } from '@/types/session.js';

const sessionSchema = new Schema<SessionRecord>(
  {
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

// TTL indexes only work on Date fields, so expiresAt can't be an ISO string like the other dates.
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const SessionModel = model<SessionRecord>('Session', sessionSchema);
