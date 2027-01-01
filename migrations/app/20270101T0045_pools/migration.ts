#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/e270847a211708147ce6bdf18619b1a765eadc2079a143b34062ee1550279704/contract';
import endContract from '../../snapshots/e270847a211708147ce6bdf18619b1a765eadc2079a143b34062ee1550279704/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/fa837ca22cc2cda4927f540ba2353ea05d5ea633e3d1d2d1e4b21067f4b09c39/contract';
import startContract from '../../snapshots/fa837ca22cc2cda4927f540ba2353ea05d5ea633e3d1d2d1e4b21067f4b09c39/contract.json' with { type: 'json' };
import { Migration, MigrationCLI } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      ...this.renameColumn({
        schema: 'public',
        table: 'Usage',
        column: 'userId',
        to: 'workspaceId',
      }),
      this.dropConstraint({
        schema: 'public',
        table: 'Usage',
        constraint: 'Usage_userId_fkey',
        kind: 'foreignKey',
      }),
      this.dropIndex({ schema: 'public', table: 'Generation', index: 'generation_month_0afdeb00' }),
      this.createIndex({
        schema: 'public',
        table: 'Generation',
        index: 'generation_month_931b4578',
        columns: ['workspaceId', 'chargedMonth'],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
