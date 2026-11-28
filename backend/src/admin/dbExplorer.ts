import crypto from 'node:crypto';
import { getPool } from '../db/pool.js';

export interface DbColumnMeta {
  name: string;
  dataType: string;
  isNullable: boolean;
  isPrimaryKey: boolean;
  defaultValue: string | null;
}

export interface DbTableMeta {
  name: string;
  rowCount: number;
  columns: DbColumnMeta[];
}

export interface DbTableRowsResult {
  table: string;
  primaryKey: string;
  columns: DbColumnMeta[];
  rows: Array<Record<string, unknown>>;
  total: number;
  limit: number;
  offset: number;
}

export interface DbQueryResult {
  command: string;
  rowCount: number;
  fields: string[];
  rows: Array<Record<string, unknown>>;
  durationMs: number;
}

export interface DbExplorerRepository {
  listTables(): Promise<DbTableMeta[]>;
  getTableRows(
    tableName: string,
    options?: { limit?: number; offset?: number; search?: string },
  ): Promise<DbTableRowsResult>;
  insertRow(tableName: string, values: Record<string, unknown>): Promise<Record<string, unknown>>;
  updateRow(
    tableName: string,
    pkValue: string,
    updates: Record<string, unknown>,
  ): Promise<Record<string, unknown> | null>;
  deleteRow(tableName: string, pkValue: string): Promise<boolean>;
  executeSql(sql: string): Promise<DbQueryResult>;
}

function quoteIdent(ident: string): string {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(ident)) {
    throw new Error(`Invalid SQL identifier: ${ident}`);
  }
  return `"${ident}"`;
}

function sanitizeCellValue(column: DbColumnMeta, raw: unknown): unknown {
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  if (column.dataType.includes('json')) {
    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      return trimmed ? JSON.parse(trimmed) : {};
    }
    return raw;
  }
  if (column.dataType === 'boolean') {
    if (typeof raw === 'boolean') return raw;
    if (raw === 'true' || raw === '1') return true;
    if (raw === 'false' || raw === '0') return false;
  }
  if (
    column.dataType === 'integer' ||
    column.dataType === 'bigint' ||
    column.dataType === 'smallint'
  ) {
    if (typeof raw === 'number') return Math.trunc(raw);
    if (typeof raw === 'string' && raw.trim() !== '') {
      const parsed = Number(raw);
      if (!Number.isNaN(parsed)) return Math.trunc(parsed);
    }
  }
  return raw;
}

async function loadTableColumns(tableName: string): Promise<{
  safeTable: string;
  columns: DbColumnMeta[];
  primaryKey: string;
}> {
  const pool = getPool();
  const tableCheck = await pool.query<{ table_name: string }>(
    `
    SELECT table_name
    FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name = $1
    LIMIT 1
    `,
    [tableName],
  );
  const foundTable = tableCheck.rows[0]?.table_name;
  if (!foundTable) {
    throw new Error(`Table "${tableName}" does not exist.`);
  }

  const [colsRes, pkRes] = await Promise.all([
    pool.query<{
      column_name: string;
      data_type: string;
      is_nullable: string;
      column_default: string | null;
    }>(
      `
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = $1
      ORDER BY ordinal_position ASC
      `,
      [foundTable],
    ),
    pool.query<{ column_name: string }>(
      `
      SELECT kcu.column_name
      FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu
        ON tc.constraint_name = kcu.constraint_name
       AND tc.table_schema = kcu.table_schema
      WHERE tc.table_schema = 'public'
        AND tc.table_name = $1
        AND tc.constraint_type = 'PRIMARY KEY'
      LIMIT 1
      `,
      [foundTable],
    ),
  ]);

  const primaryKey = pkRes.rows[0]?.column_name ?? colsRes.rows[0]?.column_name ?? 'id';
  const columns: DbColumnMeta[] = colsRes.rows.map((col) => ({
    name: col.column_name,
    dataType: col.data_type,
    isNullable: col.is_nullable === 'YES',
    isPrimaryKey: col.column_name === primaryKey,
    defaultValue: col.column_default,
  }));

  return { safeTable: foundTable, columns, primaryKey };
}

function serializeRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (k === 'password_hash') {
      out[k] = '[REDACTED_SCRYPT_HASH]';
      continue;
    }
    if (v instanceof Date) {
      out[k] = v.toISOString();
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function createPostgresDbExplorer(): DbExplorerRepository {
  return {
    async listTables() {
      const pool = getPool();
      const tablesRes = await pool.query<{ table_name: string }>(
        `
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
        ORDER BY table_name ASC
        `,
      );

      const results: DbTableMeta[] = [];
      for (const row of tablesRes.rows) {
        const { safeTable, columns } = await loadTableColumns(row.table_name);
        const countRes = await pool.query<{ count: string }>(
          `SELECT COUNT(*)::text AS count FROM ${quoteIdent(safeTable)}`,
        );
        results.push({
          name: safeTable,
          rowCount: Number(countRes.rows[0]?.count ?? 0),
          columns,
        });
      }
      return results;
    },

    async getTableRows(tableName, options = {}) {
      const pool = getPool();
      const { safeTable, columns, primaryKey } = await loadTableColumns(tableName);
      const limit = Math.min(Math.max(options.limit ?? 50, 1), 200);
      const offset = Math.max(options.offset ?? 0, 0);
      const search = options.search?.trim().toLowerCase();

      const selectableCols = columns
        .filter((c) => c.name !== 'password_hash')
        .map((c) => quoteIdent(c.name))
        .join(', ');

      const hasCreatedAt = columns.some((c) => c.name === 'created_at');
      const orderCol = hasCreatedAt ? 'created_at' : primaryKey;

      let whereSql = '';
      const params: unknown[] = [];
      if (search) {
        const searchableCols = columns.filter((c) => c.name !== 'password_hash');
        params.push(`%${search}%`);
        whereSql = `WHERE (${searchableCols
          .map((c) => `LOWER(COALESCE(${quoteIdent(c.name)}::text, '')) LIKE $1`)
          .join(' OR ')})`;
      }

      const totalRes = await pool.query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM ${quoteIdent(safeTable)} ${whereSql}`,
        params,
      );

      const rowParams = [...params, limit, offset];
      const rowsRes = await pool.query<Record<string, unknown>>(
        `
        SELECT ${selectableCols}
        FROM ${quoteIdent(safeTable)}
        ${whereSql}
        ORDER BY ${quoteIdent(orderCol)} DESC
        LIMIT $${rowParams.length - 1} OFFSET $${rowParams.length}
        `,
        rowParams,
      );

      return {
        table: safeTable,
        primaryKey,
        columns: columns.filter((c) => c.name !== 'password_hash'),
        rows: rowsRes.rows.map(serializeRow),
        total: Number(totalRes.rows[0]?.count ?? 0),
        limit,
        offset,
      };
    },

    async insertRow(tableName, values) {
      const pool = getPool();
      const { safeTable, columns, primaryKey } = await loadTableColumns(tableName);
      const colMap = new Map(columns.map((c) => [c.name, c]));

      const insertCols: string[] = [];
      const insertVals: unknown[] = [];
      const placeholders: string[] = [];

      for (const [key, rawVal] of Object.entries(values)) {
        const col = colMap.get(key);
        if (!col || key === 'password_hash') continue;
        const val = sanitizeCellValue(col, rawVal);
        if (val === undefined) continue;
        insertCols.push(quoteIdent(key));
        insertVals.push(col.dataType.includes('json') ? JSON.stringify(val) : val);
        placeholders.push(
          col.dataType.includes('json')
            ? `$${insertVals.length}::jsonb`
            : `$${insertVals.length}`,
        );
      }

      // Auto-generate text ID if primary key wasn't provided and has no default
      const pkCol = colMap.get(primaryKey);
      if (
        pkCol &&
        !values[primaryKey] &&
        !pkCol.defaultValue &&
        pkCol.dataType === 'text'
      ) {
        insertCols.unshift(quoteIdent(primaryKey));
        insertVals.unshift(`row_${crypto.randomUUID()}`);
        // Rebuild placeholders cleanly
        placeholders.length = 0;
        for (let i = 0; i < insertCols.length; i += 1) {
          const cleanName = insertCols[i].replace(/"/g, '');
          const col = colMap.get(cleanName);
          placeholders.push(
            col?.dataType.includes('json') ? `$${i + 1}::jsonb` : `$${i + 1}`,
          );
        }
      }

      if (insertCols.length === 0) {
        throw new Error('Provide at least one valid column value to insert.');
      }

      const result = await pool.query<Record<string, unknown>>(
        `INSERT INTO ${quoteIdent(safeTable)} (${insertCols.join(', ')}) VALUES (${placeholders.join(', ')}) RETURNING *`,
        insertVals,
      );
      return serializeRow(result.rows[0]);
    },

    async updateRow(tableName, pkValue, updates) {
      const pool = getPool();
      const { safeTable, columns, primaryKey } = await loadTableColumns(tableName);
      const colMap = new Map(columns.map((c) => [c.name, c]));

      const sets: string[] = [];
      const params: unknown[] = [pkValue];

      for (const [key, rawVal] of Object.entries(updates)) {
        if (key === primaryKey || key === 'password_hash' || key === 'created_at') continue;
        const col = colMap.get(key);
        if (!col) continue;
        const val = sanitizeCellValue(col, rawVal);
        if (val === undefined) continue;
        params.push(col.dataType.includes('json') ? JSON.stringify(val) : val);
        sets.push(
          `${quoteIdent(key)} = $${params.length}${col.dataType.includes('json') ? '::jsonb' : ''}`,
        );
      }

      if (colMap.has('updated_at')) {
        sets.push(`"updated_at" = NOW()`);
      }

      if (sets.length === 0) {
        throw new Error('No editable columns provided to update.');
      }

      const result = await pool.query<Record<string, unknown>>(
        `UPDATE ${quoteIdent(safeTable)} SET ${sets.join(', ')} WHERE ${quoteIdent(primaryKey)}::text = $1 RETURNING *`,
        params,
      );
      const row = result.rows[0];
      return row ? serializeRow(row) : null;
    },

    async deleteRow(tableName, pkValue) {
      const pool = getPool();
      const { safeTable, primaryKey } = await loadTableColumns(tableName);
      const result = await pool.query(
        `DELETE FROM ${quoteIdent(safeTable)} WHERE ${quoteIdent(primaryKey)}::text = $1`,
        [pkValue],
      );
      return (result.rowCount ?? 0) > 0;
    },

    async executeSql(sql) {
      const trimmed = sql.trim();
      if (!trimmed) {
        throw new Error('SQL query cannot be empty.');
      }
      if (trimmed.length > 5000) {
        throw new Error('SQL query exceeds 5000 character limit.');
      }

      const pool = getPool();
      const started = performance.now();
      const result = await pool.query<Record<string, unknown>>(trimmed);
      const durationMs = Math.round((performance.now() - started) * 100) / 100;

      const rows = Array.isArray(result.rows) ? result.rows.slice(0, 200).map(serializeRow) : [];
      const fields = Array.isArray(result.fields)
        ? result.fields.map((f) => f.name).filter((name) => name !== 'password_hash')
        : [];

      return {
        command: result.command ?? 'QUERY',
        rowCount: result.rowCount ?? rows.length,
        fields,
        rows,
        durationMs,
      };
    },
  };
}
