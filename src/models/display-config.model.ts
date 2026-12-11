import { model, Schema } from 'mongoose';
import type { DisplayConfigRecord } from '@/types/display.js';

const displayConfigSchema = new Schema<DisplayConfigRecord>({
  _id: { type: String, required: true },
  sections: {
    type: [{ _id: false, key: { type: String, required: true }, enabled: { type: Boolean, required: true } }],
    required: true,
  },
  updatedAt: { type: String, required: true },
});

export const DisplayConfigModel = model<DisplayConfigRecord>('DisplayConfig', displayConfigSchema);
