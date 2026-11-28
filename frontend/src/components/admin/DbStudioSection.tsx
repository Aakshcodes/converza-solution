import { useCallback, useEffect, useState } from 'react';
import {
  Code2,
  Database,
  Download,
  Edit3,
  Play,
  Plus,
  RefreshCw,
  Search,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteDbRow,
  executeDbSql,
  fetchDbTableRows,
  fetchDbTables,
  insertDbRow,
  updateDbRow,
} from '../../features/admin/adminApi';
import { AuthRequestError } from '../../features/auth/authApi';
import type {
  DbQueryResult,
  DbTableMeta,
  DbTableRowsResult,
} from '../../features/auth/types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { downloadCsv } from './adminFormatters';

interface DbStudioSectionProps {
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
  onMutated?: () => void;
}

type StudioMode = 'grid' | 'sql';

const PRESET_QUERIES: ReadonlyArray<{ label: string; sql: string }> = [
  {
    label: 'All Users & Roles',
    sql: 'SELECT id, full_name, work_email, phone_number, role, status, visit_count, last_visit_at FROM users ORDER BY COALESCE(last_visit_at, created_at) DESC LIMIT 50;',
  },
  {
    label: 'Recent Inquiries',
    sql: 'SELECT id, service_name, company_name, work_email, contact_number, status, email_status, created_at FROM inquiries ORDER BY created_at DESC LIMIT 50;',
  },
  {
    label: 'Activity Audit (Latest 40)',
    sql: 'SELECT id, category, event_type, actor_email, path, ip_address, summary, created_at FROM user_activity_logs ORDER BY created_at DESC LIMIT 40;',
  },
  {
    label: 'Admin Users Only',
    sql: "SELECT id, full_name, work_email, status, last_visit_at FROM users WHERE role = 'admin' ORDER BY created_at DESC;",
  },
];

function formatCellPreview(val: unknown): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

export function DbStudioSection({ onNotify, onError, onMutated }: DbStudioSectionProps) {
  const [mode, setMode] = useState<StudioMode>('grid');
  const [tables, setTables] = useState<DbTableMeta[]>([]);
  const [selectedTable, setSelectedTable] = useState<string>('users');
  const [tableData, setTableData] = useState<DbTableRowsResult | null>(null);
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const limit = 25;

  const [isLoadingTables, setIsLoadingTables] = useState(false);
  const [isLoadingRows, setIsLoadingRows] = useState(false);

  // Row edit / insert modal state
  const [rowModalMode, setRowModalMode] = useState<'edit' | 'insert' | null>(null);
  const [editingPk, setEditingPk] = useState<string | null>(null);
  const [rowDraft, setRowDraft] = useState<Record<string, string>>({});
  const [isSavingRow, setIsSavingRow] = useState(false);
  const [confirmDeletePk, setConfirmDeletePk] = useState<string | null>(null);

  // SQL Workbench state
  const [sqlInput, setSqlInput] = useState<string>(PRESET_QUERIES[0].sql);
  const [sqlResult, setSqlResult] = useState<DbQueryResult | null>(null);
  const [isRunningSql, setIsRunningSql] = useState(false);

  const loadTables = useCallback(async () => {
    setIsLoadingTables(true);
    try {
      const res = await fetchDbTables();
      setTables(res.tables);
      if (res.tables.length > 0 && !res.tables.some((t) => t.name === selectedTable)) {
        setSelectedTable(res.tables[0].name);
      }
    } catch (error) {
      onError(
        error instanceof AuthRequestError ? error.message : 'Unable to load database tables.',
      );
    } finally {
      setIsLoadingTables(false);
    }
  }, [onError, selectedTable]);

  const loadRows = useCallback(async () => {
    if (!selectedTable) return;
    setIsLoadingRows(true);
    try {
      const res = await fetchDbTableRows(selectedTable, { limit, offset, search });
      setTableData(res);
    } catch (error) {
      onError(
        error instanceof AuthRequestError ? error.message : 'Unable to load table rows.',
      );
    } finally {
      setIsLoadingRows(false);
    }
  }, [selectedTable, offset, search, onError]);

  useEffect(() => {
    void loadTables();
  }, [loadTables]);

  useEffect(() => {
    if (selectedTable && mode === 'grid') {
      void loadRows();
    }
  }, [selectedTable, mode, loadRows]);

  const openEditModal = (row: Record<string, unknown>) => {
    if (!tableData) return;
    const pkVal = String(row[tableData.primaryKey] ?? '');
    const draft: Record<string, string> = {};
    for (const col of tableData.columns) {
      if (col.name === tableData.primaryKey || col.name === 'created_at' || col.name === 'updated_at') {
        continue;
      }
      const raw = row[col.name];
      if (raw === null || raw === undefined) {
        draft[col.name] = '';
      } else if (typeof raw === 'object') {
        draft[col.name] = JSON.stringify(raw, null, 2);
      } else {
        draft[col.name] = String(raw);
      }
    }
    setEditingPk(pkVal);
    setRowDraft(draft);
    setRowModalMode('edit');
  };

  const openInsertModal = () => {
    if (!tableData) return;
    const draft: Record<string, string> = {};
    for (const col of tableData.columns) {
      if (col.name === 'created_at' || col.name === 'updated_at') continue;
      draft[col.name] = '';
    }
    setEditingPk(null);
    setRowDraft(draft);
    setRowModalMode('insert');
  };

  const handleSaveRow = async () => {
    if (!tableData || !rowModalMode || isSavingRow) return;
    setIsSavingRow(true);
    try {
      const payload: Record<string, unknown> = {};
      for (const [colName, strVal] of Object.entries(rowDraft)) {
        const colMeta = tableData.columns.find((c) => c.name === colName);
        if (!colMeta) continue;
        if (strVal.trim() === '') {
          if (rowModalMode === 'insert') continue;
          if (colMeta.isNullable) payload[colName] = null;
          else payload[colName] = '';
        } else {
          payload[colName] = strVal;
        }
      }

      if (rowModalMode === 'edit' && editingPk) {
        await updateDbRow(tableData.table, editingPk, payload);
        onNotify(`Updated row "${editingPk}" in "${tableData.table}".`);
      } else {
        await insertDbRow(tableData.table, payload);
        onNotify(`Inserted new row into "${tableData.table}".`);
      }
      setRowModalMode(null);
      await Promise.all([loadTables(), loadRows()]);
      onMutated?.();
    } catch (error) {
      onError(error instanceof AuthRequestError ? error.message : 'Unable to save database row.');
    } finally {
      setIsSavingRow(false);
    }
  };

  const handleDeleteRow = async (pkVal: string) => {
    if (!tableData) return;
    try {
      await deleteDbRow(tableData.table, pkVal);
      setConfirmDeletePk(null);
      onNotify(`Deleted row "${pkVal}" from "${tableData.table}".`);
      await Promise.all([loadTables(), loadRows()]);
      onMutated?.();
    } catch (error) {
      onError(error instanceof AuthRequestError ? error.message : 'Unable to delete row.');
    }
  };

  const handleRunSql = async () => {
    if (!sqlInput.trim() || isRunningSql) return;
    setIsRunningSql(true);
    try {
      const res = await executeDbSql(sqlInput);
      setSqlResult(res.result);
      onNotify(
        `SQL ${res.result.command} completed (${res.result.rowCount} rows in ${res.result.durationMs}ms).`,
      );
      void loadTables();
      onMutated?.();
    } catch (error) {
      onError(error instanceof AuthRequestError ? error.message : 'SQL query failed.');
    } finally {
      setIsRunningSql(false);
    }
  };

  const activeTableMeta = tables.find((t) => t.name === selectedTable) ?? null;

  return (
    <div className="db-studio-layout">
      {/* Tables Sidebar */}
      <aside className="surface-card db-tables-sidebar" aria-label="Database tables">
        <div className="db-sidebar-head">
          <span className="admin-detail-label">
            <Database size={12} aria-hidden="true" />
            <span>PostgreSQL Tables</span>
          </span>
          <button
            type="button"
            className="db-icon-btn"
            aria-label="Refresh schema"
            onClick={() => void loadTables()}
            disabled={isLoadingTables}
          >
            <RefreshCw size={13} aria-hidden="true" />
          </button>
        </div>

        <div className="db-tables-list">
          {tables.map((t) => (
            <button
              key={t.name}
              type="button"
              className={`db-table-btn ${selectedTable === t.name ? 'is-active' : ''}`}
              onClick={() => {
                setSelectedTable(t.name);
                setOffset(0);
                setMode('grid');
              }}
            >
              <span className="db-table-btn-name">
                <Table2 size={14} aria-hidden="true" />
                <span>{t.name}</span>
              </span>
              <span className="db-table-btn-count">{t.rowCount}</span>
            </button>
          ))}
        </div>

        {activeTableMeta ? (
          <div className="db-schema-box">
            <span className="admin-detail-label">Schema ({activeTableMeta.columns.length} cols)</span>
            <div className="db-schema-cols">
              {activeTableMeta.columns.map((col) => (
                <div key={col.name} className="db-schema-col-row">
                  <span className="db-schema-col-name">
                    {col.name}
                    {col.isPrimaryKey ? ' 🔑' : ''}
                  </span>
                  <span className="db-schema-col-type">{col.dataType}</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </aside>

      {/* Main Studio Area */}
      <div className="db-studio-main">
        <div className="surface-card db-studio-toolbar">
          <div className="admin-tabs" role="tablist" aria-label="Database studio mode">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'grid'}
              className={`admin-tab-btn ${mode === 'grid' ? 'is-active' : ''}`}
              onClick={() => setMode('grid')}
            >
              <Table2 size={14} aria-hidden="true" />
              <span>Table Data Grid</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'sql'}
              className={`admin-tab-btn ${mode === 'sql' ? 'is-active' : ''}`}
              onClick={() => setMode('sql')}
            >
              <Code2 size={14} aria-hidden="true" />
              <span>SQL Query Console</span>
            </button>
          </div>

          {mode === 'grid' ? (
            <div className="admin-filters-row">
              <div className="admin-search-wrap">
                <Search size={14} className="admin-search-icon" aria-hidden="true" />
                <input
                  type="search"
                  className="admin-search-input"
                  placeholder={`Search rows in ${selectedTable}...`}
                  aria-label="Search table rows"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setOffset(0);
                  }}
                />
              </div>
              <Button variant="primary" size="sm" onClick={openInsertModal}>
                <Plus size={14} aria-hidden="true" />
                <span>Insert Row</span>
              </Button>
              {tableData ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    downloadCsv(
                      `${tableData.table}.csv`,
                      tableData.columns.map((c) => c.name),
                      tableData.rows.map((r) => tableData.columns.map((c) => r[c.name])),
                    )
                  }
                >
                  <Download size={14} aria-hidden="true" />
                  <span>CSV</span>
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>

        {mode === 'grid' ? (
          <div className="surface-card db-grid-card">
            {tableData && tableData.rows.length > 0 ? (
              <>
                <div className="db-table-scroll">
                  <table className="db-data-table">
                    <thead>
                      <tr>
                        <th>Actions</th>
                        {tableData.columns.map((col) => (
                          <th key={col.name}>
                            <span>{col.name}</span>
                            <span className="db-col-type-tag">{col.dataType}</span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {tableData.rows.map((row, idx) => {
                        const pkVal = String(row[tableData.primaryKey] ?? idx);
                        return (
                          <tr key={pkVal}>
                            <td className="db-row-actions-cell">
                              <button
                                type="button"
                                className="db-icon-btn"
                                title="Edit row"
                                aria-label={`Edit row ${pkVal}`}
                                onClick={() => openEditModal(row)}
                              >
                                <Edit3 size={13} aria-hidden="true" />
                              </button>
                              {confirmDeletePk === pkVal ? (
                                <button
                                  type="button"
                                  className="db-danger-confirm-btn"
                                  onClick={() => void handleDeleteRow(pkVal)}
                                >
                                  Delete?
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="db-icon-btn"
                                  title="Delete row"
                                  aria-label={`Delete row ${pkVal}`}
                                  onClick={() => setConfirmDeletePk(pkVal)}
                                >
                                  <Trash2 size={13} aria-hidden="true" />
                                </button>
                              )}
                            </td>
                            {tableData.columns.map((col) => (
                              <td key={col.name} title={formatCellPreview(row[col.name])}>
                                <span className="db-cell-text">
                                  {formatCellPreview(row[col.name])}
                                </span>
                              </td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="db-pagination-bar">
                  <span className="text-caption">
                    Showing {offset + 1}–{Math.min(offset + tableData.rows.length, tableData.total)}{' '}
                    of {tableData.total} rows in <strong>{tableData.table}</strong>
                  </span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={offset === 0 || isLoadingRows}
                      onClick={() => setOffset((p) => Math.max(0, p - limit))}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={offset + limit >= tableData.total || isLoadingRows}
                      onClick={() => setOffset((p) => p + limit)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="admin-empty-card">
                {isLoadingRows ? 'Loading table rows...' : 'No rows found in this table.'}
              </div>
            )}
          </div>
        ) : (
          <div className="surface-card db-sql-card">
            <div className="db-sql-presets">
              <span className="admin-detail-label">Quick Queries:</span>
              {PRESET_QUERIES.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className="admin-filter-pill"
                  onClick={() => setSqlInput(preset.sql)}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <textarea
              className="db-sql-editor"
              aria-label="PostgreSQL query editor"
              value={sqlInput}
              onChange={(e) => setSqlInput(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault();
                  void handleRunSql();
                }
              }}
              spellCheck={false}
            />

            <div className="db-sql-actions">
              <span className="text-caption">
                Press <code>Ctrl+Enter</code> to execute directly against PostgreSQL
              </span>
              <Button
                variant="primary"
                size="sm"
                onClick={() => void handleRunSql()}
                disabled={isRunningSql}
              >
                <Play size={14} aria-hidden="true" />
                <span>{isRunningSql ? 'Executing...' : 'Run SQL Query'}</span>
              </Button>
            </div>

            {sqlResult ? (
              <div className="db-sql-results">
                <div className="db-sql-result-meta">
                  <Badge tone="info">{sqlResult.command}</Badge>
                  <span className="text-caption">
                    {sqlResult.rowCount} rows · {sqlResult.durationMs}ms
                  </span>
                  {sqlResult.rows.length > 0 ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        downloadCsv(
                          'sql-query-result.csv',
                          sqlResult.fields,
                          sqlResult.rows.map((r) => sqlResult.fields.map((f) => r[f])),
                        )
                      }
                    >
                      <Download size={13} aria-hidden="true" />
                      <span>Export Result</span>
                    </Button>
                  ) : null}
                </div>

                {sqlResult.rows.length > 0 ? (
                  <div className="db-table-scroll">
                    <table className="db-data-table">
                      <thead>
                        <tr>
                          {sqlResult.fields.map((field) => (
                            <th key={field}>{field}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {sqlResult.rows.map((row, idx) => (
                          <tr key={idx}>
                            {sqlResult.fields.map((field) => (
                              <td key={field}>
                                <span className="db-cell-text">
                                  {formatCellPreview(row[field])}
                                </span>
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-caption" style={{ margin: '12px 0 0' }}>
                    Statement executed cleanly (0 result rows returned).
                  </p>
                )}
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Insert / Edit Row Modal */}
      {rowModalMode && tableData ? (
        <div
          className="admin-drawer-backdrop"
          style={{ justifyContent: 'center', alignItems: 'center', padding: 16 }}
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRowModalMode(null);
          }}
        >
          <div
            className="surface-card admin-modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="db-row-modal-title"
          >
            <div className="admin-drawer-header">
              <div>
                <Badge tone="info">{tableData.table}</Badge>
                <h3 id="db-row-modal-title" className="heading-card" style={{ marginTop: 6 }}>
                  {rowModalMode === 'edit' ? `Edit Row (${editingPk})` : 'Insert New Row'}
                </h3>
              </div>
              <button
                type="button"
                className="mobile-nav-close"
                aria-label="Close row editor"
                onClick={() => setRowModalMode(null)}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="admin-modal-body">
              {Object.entries(rowDraft).map(([colName, value]) => {
                const meta = tableData.columns.find((c) => c.name === colName);
                const isJsonOrLong =
                  meta?.dataType.includes('json') || colName === 'message' || value.length > 60;
                return (
                  <div key={colName} className="field-group">
                    <div className="field-label-row">
                      <label htmlFor={`db-col-${colName}`} className="field-label">
                        {colName}
                      </label>
                      <span className="field-hint">{meta?.dataType ?? 'text'}</span>
                    </div>
                    {isJsonOrLong ? (
                      <textarea
                        id={`db-col-${colName}`}
                        className="admin-notes-textarea"
                        value={value}
                        onChange={(e) =>
                          setRowDraft((prev) => ({ ...prev, [colName]: e.target.value }))
                        }
                      />
                    ) : (
                      <input
                        id={`db-col-${colName}`}
                        type="text"
                        className="admin-search-input"
                        style={{ paddingLeft: 12, borderRadius: 'var(--radius-xs)' }}
                        value={value}
                        onChange={(e) =>
                          setRowDraft((prev) => ({ ...prev, [colName]: e.target.value }))
                        }
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="admin-modal-footer">
              <Button variant="secondary" size="sm" onClick={() => setRowModalMode(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={isSavingRow}
                onClick={() => void handleSaveRow()}
              >
                {isSavingRow
                  ? 'Saving...'
                  : rowModalMode === 'edit'
                    ? 'Save Changes'
                    : 'Insert Row'}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
