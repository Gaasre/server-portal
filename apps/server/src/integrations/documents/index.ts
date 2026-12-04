import type { DocumentsViews } from '@server-portal/contract';
import { createDocumentsClient } from '../../platform/clients/documents.ts';
import type { Detail, IntegrationServerPart } from '../part.ts';

/** The newest documents each size lists: Small and Wide show numbers only. */
const TAKE: Record<Detail, number> = { count: 0, line: 0, list: 5, full: 5 };

export const documents: IntegrationServerPart = {
  async check({ http }, t) {
    const about = await createDocumentsClient({ http, ...t }).about();
    return `${about.documents.toLocaleString('en')} ${about.documents === 1 ? 'document' : 'documents'}`;
  },

  /** Asked again every 10 s while a document is being processed, otherwise every 2 minutes. */
  async load(ctx) {
    const s = await createDocumentsClient({ http: ctx.deps.http, ...ctx.target }).stats();
    const data: DocumentsViews['library'] = { ...s, recent: s.recent.slice(0, TAKE[ctx.detail]) };
    return { data, nextMs: s.processing > 0 ? 10_000 : 2 * 60_000 };
  },
};
