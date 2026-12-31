#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/203e31395936d7d3e5e7d182cee52ab115134f52cb896255f4ba9d7a697d61f6/contract';
import endContract from '../../snapshots/203e31395936d7d3e5e7d182cee52ab115134f52cb896255f4ba9d7a697d61f6/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/34905da222d7db24d5236ae36fd55bf8ed6f91a5d1b1609c61f8b5b7aaeac526/contract';
import startContract from '../../snapshots/34905da222d7db24d5236ae36fd55bf8ed6f91a5d1b1609c61f8b5b7aaeac526/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, sql } from '@prisma/orm-postgres/migration';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';

// Everything made before teams stays personal, so each row belongs to the person who made it.
const { sql: db } = postgres({ contract: contractFromJson<End>(endContract) });

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropConstraint({
        schema: 'public',
        table: 'Asset',
        constraint: 'Asset_chatId_userId_fkey',
        kind: 'foreignKey',
      }),
      this.dropConstraint({
        schema: 'public',
        table: 'Generation',
        constraint: 'Generation_chatId_userId_fkey',
        kind: 'foreignKey',
      }),
      this.dropConstraint({
        schema: 'public',
        table: 'Message',
        constraint: 'Message_chatId_userId_fkey',
        kind: 'foreignKey',
      }),
      this.dropConstraint({ schema: 'public', table: 'Chat', constraint: 'Chat_id_userId_key' }),
      this.dropIndex({ schema: 'public', table: 'Chat', index: 'chat_sidebar_b0ca8314' }),
      this.addColumn({
        schema: 'public',
        table: 'Asset',
        column: col('workspaceId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.dataTransform(this.endContract, 'backfill-Asset-workspaceId', {
        backfillsColumn: { schema: 'public', table: 'Asset', column: 'workspaceId' },
        check: () => db.public.Asset.select('id').where((row, fns) => fns.eq(row.workspaceId, null)).limit(1),
        run: () => db.public.Asset.update((row) => ({ workspaceId: row.userId })).where((row, fns) => fns.eq(row.workspaceId, null)),
      }),
      this.setNotNull({ schema: 'public', table: 'Asset', column: 'workspaceId' }),
      this.addColumn({
        schema: 'public',
        table: 'Chat',
        column: col('workspaceId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.dataTransform(this.endContract, 'backfill-Chat-workspaceId', {
        backfillsColumn: { schema: 'public', table: 'Chat', column: 'workspaceId' },
        check: () => db.public.Chat.select('id').where((row, fns) => fns.eq(row.workspaceId, null)).limit(1),
        run: () => db.public.Chat.update((row) => ({ workspaceId: row.userId })).where((row, fns) => fns.eq(row.workspaceId, null)),
      }),
      this.setNotNull({ schema: 'public', table: 'Chat', column: 'workspaceId' }),
      this.addColumn({
        schema: 'public',
        table: 'Generation',
        column: col('workspaceId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.dataTransform(this.endContract, 'backfill-Generation-workspaceId', {
        backfillsColumn: { schema: 'public', table: 'Generation', column: 'workspaceId' },
        check: () => db.public.Generation.select('id').where((row, fns) => fns.eq(row.workspaceId, null)).limit(1),
        run: () => db.public.Generation.update((row) => ({ workspaceId: row.userId })).where((row, fns) => fns.eq(row.workspaceId, null)),
      }),
      this.setNotNull({ schema: 'public', table: 'Generation', column: 'workspaceId' }),
      this.addColumn({
        schema: 'public',
        table: 'Message',
        column: col('workspaceId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.dataTransform(this.endContract, 'backfill-Message-workspaceId', {
        backfillsColumn: { schema: 'public', table: 'Message', column: 'workspaceId' },
        check: () => db.public.Message.select('id').where((row, fns) => fns.eq(row.workspaceId, null)).limit(1),
        run: () => db.public.Message.update((row) => ({ workspaceId: row.userId })).where((row, fns) => fns.eq(row.workspaceId, null)),
      }),
      this.setNotNull({ schema: 'public', table: 'Message', column: 'workspaceId' }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Asset',
        constraint: 'asset_workspace_2360f65c',
        expression: sql`"workspaceId" = "userId" OR starts_with("workspaceId", 'org_')`,
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Chat',
        constraint: 'chat_workspace_2360f65c',
        expression: sql`"workspaceId" = "userId" OR starts_with("workspaceId", 'org_')`,
      }),
      this.addUnique({
        schema: 'public',
        table: 'Chat',
        constraint: 'Chat_id_workspaceId_key',
        columns: ['id', 'workspaceId'],
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Generation',
        constraint: 'generation_workspace_2360f65c',
        expression: sql`"workspaceId" = "userId" OR starts_with("workspaceId", 'org_')`,
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Message',
        constraint: 'message_workspace_2360f65c',
        expression: sql`"workspaceId" = "userId" OR starts_with("workspaceId", 'org_')`,
      }),
      this.createIndex({
        schema: 'public',
        table: 'Chat',
        index: 'chat_sidebar_f6a3dad5',
        columns: ['workspaceId', { name: 'lastMessageAt', direction: 'desc' }],
        extras: { where: sql`"deletedAt" IS NULL` },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Asset',
        foreignKey: {
          name: 'Asset_chatId_workspaceId_fkey',
          columns: ['chatId', 'workspaceId'],
          references: { schema: 'public', table: 'Chat', columns: ['id', 'workspaceId'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Generation',
        foreignKey: {
          name: 'Generation_chatId_workspaceId_fkey',
          columns: ['chatId', 'workspaceId'],
          references: { schema: 'public', table: 'Chat', columns: ['id', 'workspaceId'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Message',
        foreignKey: {
          name: 'Message_chatId_workspaceId_fkey',
          columns: ['chatId', 'workspaceId'],
          references: { schema: 'public', table: 'Chat', columns: ['id', 'workspaceId'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
