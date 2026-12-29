#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/34905da222d7db24d5236ae36fd55bf8ed6f91a5d1b1609c61f8b5b7aaeac526/contract';
import endContract from '../../snapshots/34905da222d7db24d5236ae36fd55bf8ed6f91a5d1b1609c61f8b5b7aaeac526/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createSchema({ schema: 'public' }),
      this.createTable({
        schema: 'public',
        table: 'Asset',
        columns: [
          col('chatId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('cloudinaryId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('fingerprint', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('format', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('generationId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('headline', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('height', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('kind', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('parentId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('publicId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('width', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('Asset_kind_check_bf75e2dc', sql`"kind" IN ('upload', 'generated')`),
          checkExpression(
            'asset_kind_fields_ce244d34',
            sql`("kind" = 'upload' AND "fingerprint" IS NOT NULL AND "parentId" IS NULL AND "generationId" IS NULL AND "headline" IS NULL) OR ("kind" = 'generated' AND "fingerprint" IS NULL AND "parentId" IS NOT NULL AND "generationId" IS NOT NULL)`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Chat',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('deletedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('lastMessageAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('selectedAssetId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('title', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('variations', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('chat_variations_3f2c16e4', sql`"variations" IN (2, 3, 4)`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Generation',
        columns: [
          col('action', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('chargedMonth', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('chatId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('cost', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('failureReason', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('finishedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('idempotencyKey', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('messageId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('model', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('position', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('providerTaskId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('sourceAssetId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('startedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('status', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'Generation_action_check_41d43407',
            sql`"action" IN ('generate', 'edit', 'background', 'remove', 'fill', 'upscale')`,
          ),
          checkExpression(
            'Generation_failureReason_check_35841fed',
            sql`"failureReason" IN ('refused', 'timeout', 'service_error', 'chat_deleted')`,
          ),
          checkExpression(
            'Generation_status_check_d0e38641',
            sql`"status" IN ('queued', 'running', 'succeeded', 'failed')`,
          ),
          checkExpression(
            'generation_failure_reason_da7e7f69',
            sql`"failureReason" IS NULL OR "status" = 'failed'`,
          ),
          checkExpression(
            'generation_links_together_af6dc8fa',
            sql`("chatId" IS NULL) = ("messageId" IS NULL) AND ("chatId" IS NULL) = ("sourceAssetId" IS NULL)`,
          ),
          checkExpression(
            'generation_model_7af0f979',
            sql`"status" NOT IN ('running', 'succeeded') OR "model" IS NOT NULL`,
          ),
          checkExpression(
            'generation_position_f1caae50',
            sql`("action" IN ('fill', 'upscale')) = ("position" IS NULL)`,
          ),
          checkExpression(
            'generation_receipt_finished_982e97af',
            sql`"chatId" IS NOT NULL OR "status" IN ('succeeded', 'failed')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Message',
        columns: [
          col('chatId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('photoAssetId', 'uuid', { codecRef: { codecId: 'pg/uuid@1' } }),
          col('prompt', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('requestId', 'uuid', { notNull: true, codecRef: { codecId: 'pg/uuid@1' } }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Usage',
        columns: [
          col('month', 'date', { notNull: true, codecRef: { codecId: 'pg/date-string@1' } }),
          col('used', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['userId', 'month']),
          checkExpression('usage_first_day_05ba17c5', sql`EXTRACT(DAY FROM "month") = 1`),
          checkExpression('usage_not_negative_af2c0a2b', sql`"used" >= 0`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'User',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('deletedAt', 'timestamptz(3)', {
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Asset',
        constraint: 'Asset_generationId_key',
        columns: ['generationId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Asset',
        constraint: 'Asset_id_chatId_key',
        columns: ['id', 'chatId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Asset',
        constraint: 'Asset_publicId_key',
        columns: ['publicId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Chat',
        constraint: 'Chat_id_userId_key',
        columns: ['id', 'userId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Generation',
        constraint: 'Generation_userId_idempotencyKey_key',
        columns: ['userId', 'idempotencyKey'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Message',
        constraint: 'Message_id_chatId_key',
        columns: ['id', 'chatId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Message',
        constraint: 'Message_userId_requestId_key',
        columns: ['userId', 'requestId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Asset',
        index: 'asset_chat_71a5d35d',
        columns: ['chatId', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Chat',
        index: 'chat_deleted_e6b91f63',
        columns: ['deletedAt'],
        extras: { where: sql`"deletedAt" IS NOT NULL` },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Chat',
        index: 'chat_sidebar_b0ca8314',
        columns: ['userId', { name: 'lastMessageAt', direction: 'desc' }],
        extras: { where: sql`"deletedAt" IS NULL` },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Generation',
        index: 'generation_chat_53965835',
        columns: ['chatId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Generation',
        index: 'generation_month_0afdeb00',
        columns: ['userId', 'chargedMonth'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Generation',
        index: 'generation_one_per_form_7b048870',
        columns: ['sourceAssetId', 'action'],
        extras: {
          where: sql`"action" IN ('fill', 'upscale') AND "status" <> 'failed'`,
          unique: true,
        },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Generation',
        index: 'generation_one_per_place_f21f0988',
        columns: ['messageId', 'position'],
        extras: { where: sql`"position" IS NOT NULL AND "status" <> 'failed'`, unique: true },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Generation',
        index: 'generation_unfinished_66d54f91',
        columns: ['status', 'createdAt'],
        extras: { where: sql`"status" IN ('queued', 'running')` },
      }),
      this.createIndex({
        schema: 'public',
        table: 'Message',
        index: 'message_chat_71a5d35d',
        columns: ['chatId', 'createdAt'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Asset',
        foreignKey: {
          name: 'Asset_generationId_fkey',
          columns: ['generationId'],
          references: { schema: 'public', table: 'Generation', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Asset',
        foreignKey: {
          name: 'Asset_chatId_userId_fkey',
          columns: ['chatId', 'userId'],
          references: { schema: 'public', table: 'Chat', columns: ['id', 'userId'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Asset',
        foreignKey: {
          name: 'Asset_parentId_chatId_fkey',
          columns: ['parentId', 'chatId'],
          references: { schema: 'public', table: 'Asset', columns: ['id', 'chatId'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Asset',
        foreignKey: {
          name: 'Asset_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Chat',
        foreignKey: {
          name: 'Chat_selectedAssetId_id_fkey',
          columns: ['selectedAssetId', 'id'],
          references: { schema: 'public', table: 'Asset', columns: ['id', 'chatId'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Chat',
        foreignKey: {
          name: 'Chat_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Generation',
        foreignKey: {
          name: 'Generation_chatId_userId_fkey',
          columns: ['chatId', 'userId'],
          references: { schema: 'public', table: 'Chat', columns: ['id', 'userId'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Generation',
        foreignKey: {
          name: 'Generation_messageId_chatId_fkey',
          columns: ['messageId', 'chatId'],
          references: { schema: 'public', table: 'Message', columns: ['id', 'chatId'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Generation',
        foreignKey: {
          name: 'Generation_sourceAssetId_chatId_fkey',
          columns: ['sourceAssetId', 'chatId'],
          references: { schema: 'public', table: 'Asset', columns: ['id', 'chatId'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Generation',
        foreignKey: {
          name: 'Generation_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Message',
        foreignKey: {
          name: 'Message_chatId_userId_fkey',
          columns: ['chatId', 'userId'],
          references: { schema: 'public', table: 'Chat', columns: ['id', 'userId'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Message',
        foreignKey: {
          name: 'Message_photoAssetId_chatId_fkey',
          columns: ['photoAssetId', 'chatId'],
          references: { schema: 'public', table: 'Asset', columns: ['id', 'chatId'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Message',
        foreignKey: {
          name: 'Message_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Usage',
        foreignKey: {
          name: 'Usage_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
