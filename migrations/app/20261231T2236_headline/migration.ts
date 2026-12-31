#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/203e31395936d7d3e5e7d182cee52ab115134f52cb896255f4ba9d7a697d61f6/contract';
import startContract from '../../snapshots/203e31395936d7d3e5e7d182cee52ab115134f52cb896255f4ba9d7a697d61f6/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/fa837ca22cc2cda4927f540ba2353ea05d5ea633e3d1d2d1e4b21067f4b09c39/contract';
import endContract from '../../snapshots/fa837ca22cc2cda4927f540ba2353ea05d5ea633e3d1d2d1e4b21067f4b09c39/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'Asset',
        column: col('headlineTone', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Asset',
        constraint: 'Asset_headlineTone_check_8a6981ee',
        expression: sql`"headlineTone" IN ('dark', 'light')`,
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'Asset',
        constraint: 'asset_headline_9d3c4387',
        expression: sql`("headline" IS NULL) = ("headlineTone" IS NULL) AND ("headline" IS NULL OR char_length("headline") BETWEEN 1 AND 40)`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
