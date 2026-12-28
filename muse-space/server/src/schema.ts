// Drizzle ORM schema mirror of drizzle/0001_initial.sql (MIT, 100% Original).
import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const members = sqliteTable('members', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  role: text('role').notNull().default(''),
  kind: text('kind').notNull().default('web_ai'),
  platform: text('platform').notNull().default('custom'),
  relayMode: text('relay_mode').notNull().default('verbatim_web'),
  avatarColor: text('avatar_color').notNull().default('#07C160'),
  systemNote: text('system_note').notNull().default(''),
  active: integer('active').notNull().default(1),
  createdAt: text('created_at').notNull(),
});

export const messages = sqliteTable('messages', {
  id: text('id').primaryKey(),
  channelId: text('channel_id').notNull().default('main'),
  senderId: text('sender_id').notNull(),
  senderName: text('sender_name').notNull(),
  senderKind: text('sender_kind').notNull().default('owner'),
  body: text('body').notNull(),
  replyToId: text('reply_to_id'),
  mentionsJson: text('mentions_json').notNull().default('[]'),
  cardJson: text('card_json'),
  source: text('source').notNull().default('space'),
  remoteId: text('remote_id'),
  createdAt: text('created_at').notNull(),
});

export const tasks = sqliteTable('tasks', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  assigneeId: text('assignee_id'),
  assigneeName: text('assignee_name').notNull().default(''),
  status: text('status').notNull().default('queued'),
  summary: text('summary').notNull().default(''),
  requiresOwnerApproval: integer('requires_owner_approval').notNull().default(0),
  createdBy: text('created_by').notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const escalations = sqliteTable('escalations', {
  id: text('id').primaryKey(),
  taskId: text('task_id'),
  title: text('title').notNull(),
  detail: text('detail').notNull().default(''),
  severity: text('severity').notNull().default('approval'),
  status: text('status').notNull().default('open'),
  resolutionNote: text('resolution_note').notNull().default(''),
  createdAt: text('created_at').notNull(),
  resolvedAt: text('resolved_at'),
});

export const spaceState = sqliteTable('space_state', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const auditLog = sqliteTable('audit_log', {
  id: text('id').primaryKey(),
  eventType: text('event_type').notNull(),
  actorId: text('actor_id').notNull(),
  detailJson: text('detail_json').notNull().default('{}'),
  createdAt: text('created_at').notNull(),
});
