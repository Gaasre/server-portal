import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/** Icons stored in the data folder as `icons/<id>.<format>`. */
export const icon = sqliteTable('icon', {
  id: text('id').primaryKey(),
  source: text('source', { enum: ['catalog', 'upload'] }).notNull(),
  /** The catalog icon it was copied from. Unique, so an icon picked twice is stored once. */
  name: text('name').unique(),
  format: text('format', { enum: ['svg', 'png', 'jpeg', 'webp'] }).notNull(),
  /** When it was last uploaded or picked. The sweep leaves recent icons alone, so one in an open form survives. */
  pickedAt: integer('picked_at', { mode: 'timestamp_ms' }).notNull(),
});
