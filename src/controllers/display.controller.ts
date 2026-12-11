import type { RequestHandler } from 'express';
import { z } from 'zod';
import { buildWebSnapshot } from '@/services/display.service.js';
import type { DisplayDeps } from '@/types/display.js';
import { SECTION_KEYS } from '@/types/section.js';
import { sendSuccess } from '@/utils/response.js';

export const DisplayConfigBody = z
  .object({
    sections: z.array(z.object({ key: z.enum(SECTION_KEYS), enabled: z.boolean() })),
  })
  .superRefine((body, ctx) => {
    const keys = body.sections.map((section) => section.key);
    const seen = new Set(keys);

    if (seen.size !== keys.length) {
      const duplicates = [...new Set(keys.filter((key, i) => keys.indexOf(key) !== i))];
      ctx.addIssue({ code: 'custom', message: `Duplicate sections: ${duplicates.join(', ')}`, path: ['sections'] });
    }

    const missing = SECTION_KEYS.filter((key) => !seen.has(key));
    if (missing.length > 0) {
      ctx.addIssue({ code: 'custom', message: `Missing sections: ${missing.join(', ')}`, path: ['sections'] });
    }

    if (!body.sections.some((section) => section.enabled)) {
      ctx.addIssue({ code: 'custom', message: 'At least one section must be enabled', path: ['sections'] });
    }
  });

export function createSnapshotController(deps: DisplayDeps): RequestHandler {
  return (_req, res) => {
    sendSuccess(res, buildWebSnapshot(deps.aggregator.getAll(), deps.now()));
  };
}
