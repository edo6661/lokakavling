/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Search,
  ChevronRight,
  ChevronDown,
  ChevronLeft,
  Eye,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import EmptyState from './EmptyState';
import { TableSkeleton } from './Skeleton';

interface Column {
  header: string;
  accessor: string;
  render?: (value: any, row: any) => React.ReactNode;
  /** Default true — set false for multi-line cells (e.g. kavling lists). */
  nowrap?: boolean;
  /** Tailwind min-width class, e.g. `min-w-[260px]` */
  minWidth?: string;
  /** Extra classes on header and body cells for this column. */
  className?: string;
  /** Default true — set false to allow multi-line column headers. */
  headerNowrap?: boolean;
  /** Enable client-side column sorting when true. */
  sortable?: boolean;
  /** Optional custom value extractor for sorting. */
  sortValue?: (row: any) => string | number | Date | null | undefined;
}

interface DataTableProps {
  title: string;
  columns: Column[];
  data: any[];
  onAdd?: () => void;
  addLabel?: string;
  onDetail?: (item: any) => void;
  onEdit?: (item: any) => void;
  onDelete?: (item: any) => void;
  expandedRowRender?: (row: any) => React.ReactNode;
  onRowClick?: (row: any) => void;
  serverSide?: boolean;
  searchTerm?: string;
  onSearchChange?: (val: string) => void;
  page?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
  toolbarPrefix?: React.ReactNode;
  pageSize?: number;
  pageSizeOptions?: number[];
  onPageSizeChange?: (size: number) => void;
  /** Custom client-side search; when set, replaces default column accessor matching. */
  filterRow?: (row: any, searchTerm: string) => boolean;
  searchPlaceholder?: string;
  /** Tighter cell padding for wide tables. */
  dense?: boolean;
  /** Always show action buttons instead of revealing on row hover. */
  alwaysShowActions?: boolean;
  /** Extra classes per data row (e.g. selected paste-upload row). */
  getRowClassName?: (row: any) => string;
  /** Show skeleton rows while loading. */
  isLoading?: boolean;
  /** Custom empty state title/description. */
  emptyTitle?: string;
  emptyDescription?: string;
}

type SortDirection = 'asc' | 'desc';

const DataTable = ({
  title,
  columns,
  data,
  onAdd,
  addLabel,
  onDetail,
  onEdit,
  onDelete,
  expandedRowRender,
  onRowClick,
  serverSide = false,
  searchTerm = '',
  onSearchChange,
  page = 1,
  totalPages = 1,
  onPageChange,
  toolbarPrefix,
  pageSize = 10,
  pageSizeOptions = [10, 25, 50, 100],
  onPageSizeChange,
  filterRow,
  searchPlaceholder,
  dense = false,
  alwaysShowActions = false,
  getRowClassName,
  isLoading = false,
  emptyTitle,
  emptyDescription,
}: DataTableProps) => {
  const { t } = useTranslation('common');
  const cellPad = dense ? 'px-3 py-2.5' : 'px-5 py-3.5';
  const headPad = dense ? 'px-3 py-3' : 'px-5 py-3.5';

  const [localSearchTerm, setLocalSearchTerm] = useState(searchTerm);
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
  const [sortState, setSortState] = useState<{ key: string; direction: SortDirection } | null>(null);

  useEffect(() => {
    setLocalSearchTerm(searchTerm);
  }, [searchTerm]);

  useEffect(() => {
    if (serverSide && onSearchChange) {
      const timeoutId = setTimeout(() => {
        if (localSearchTerm !== searchTerm) {
          onSearchChange(localSearchTerm);
        }
      }, 500);
      return () => clearTimeout(timeoutId);
    }
  }, [localSearchTerm, serverSide, onSearchChange, searchTerm]);

  const toggleRow = (rowId: string) => {
    setExpandedRows((prev) => ({ ...prev, [rowId]: !prev[rowId] }));
  };

  const handleSort = (accessor: string) => {
    setSortState((prev) => {
      if (!prev || prev.key !== accessor) {
        return { key: accessor, direction: 'asc' };
      }
      if (prev.direction === 'asc') {
        return { key: accessor, direction: 'desc' };
      }
      return null;
    });
  };

  const filteredData = useMemo(() => {
    if (serverSide) return data;
    const term = localSearchTerm.trim();
    if (!term) return data;
    if (filterRow) {
      return data.filter((row) => filterRow(row, term));
    }
    const lowercasedTerm = term.toLowerCase();
    return data.filter((row) => {
      return columns.some((col) => {
        const value = row[col.accessor];
        if (value == null) return false;
        return String(value).toLowerCase().includes(lowercasedTerm);
      });
    });
  }, [data, localSearchTerm, columns, serverSide, filterRow]);

  const sortedData = useMemo(() => {
    if (!sortState) return filteredData;
    const targetCol = columns.find((col) => col.accessor === sortState.key);
    const dir = sortState.direction === 'asc' ? 1 : -1;

    return [...filteredData].sort((a, b) => {
      const valA = targetCol?.sortValue ? targetCol.sortValue(a) : a[sortState.key];
      const valB = targetCol?.sortValue ? targetCol.sortValue(b) : b[sortState.key];

      if (valA == null && valB == null) return 0;
      if (valA == null) return 1;
      if (valB == null) return -1;

      if (valA instanceof Date && valB instanceof Date) {
        return (valA.getTime() - valB.getTime()) * dir;
      }

      if (typeof valA === 'number' && typeof valB === 'number') {
        return (valA - valB) * dir;
      }

      return String(valA).localeCompare(String(valB), undefined, { numeric: true, sensitivity: 'base' }) * dir;
    });
  }, [filteredData, sortState, columns]);

  const hasActions = !!(onDetail || onEdit || onDelete);
  const totalCols = columns.length + (expandedRowRender ? 1 : 0) + (hasActions ? 1 : 0);

  const getPageNumbers = () => {
    const delta = 1;
    const range: (number | string)[] = [];
    for (let i = Math.max(2, page - delta); i <= Math.min(totalPages - 1, page + delta); i++) {
      range.push(i);
    }
    if (page - delta > 2) range.unshift('...');
    if (page + delta < totalPages - 1) range.push('...');
    range.unshift(1);
    if (totalPages > 1) range.push(totalPages);
    return range;
  };

  const resolvedAddLabel = addLabel || t('table.addLabel', { title });

  return (
    <div className="bg-white rounded-[14px] border border-[#E2DDD3] overflow-hidden flex flex-col transition-all duration-300">
      <div className="p-5 border-b border-[#EFECE5] flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 sticky top-0 z-30 bg-white">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-bold text-[#16221F]">{title}</h2>
        </div>

        <div className="no-print flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
          {toolbarPrefix}
          <div className="relative w-full sm:w-72 group">
            <Search
              size={16}
              aria-hidden="true"
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6E7B77] group-focus-within:text-[#14332D] transition-colors"
            />
            <input
              type="text"
              aria-label={searchPlaceholder || t('actions.search')}
              placeholder={searchPlaceholder || `${t('actions.search')}...`}
              value={localSearchTerm}
              onChange={(e) => setLocalSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#E2DDD3] rounded-[10px] text-sm focus:outline-none focus:ring-4 focus:ring-[#14332D]/10 focus:border-[#14332D] transition-all text-[#16221F] placeholder:text-[#6E7B77]"
            />
          </div>

          {onAdd && (
            <button
              type="button"
              onClick={onAdd}
              aria-label={resolvedAddLabel}
              title={resolvedAddLabel}
              className="w-full sm:w-auto flex items-center justify-center gap-2 bg-[#14332D] text-white px-4 py-2.5 rounded-[10px] hover:bg-[#1D473F] transition-all font-semibold text-sm cursor-pointer active:scale-95 shrink-0"
            >
              <Plus size={16} strokeWidth={2.5} aria-hidden="true" />
              {addLabel && <span>{addLabel}</span>}
            </button>
          )}
        </div>
      </div>

      <div className="overflow-auto custom-scrollbar max-h-[65vh]">
        {isLoading ? (
          <TableSkeleton rows={5} cols={Math.min(Math.max(columns.length, 3), 7)} />
        ) : (
          <table className="w-full text-sm text-left border-collapse table-auto">
            <thead className="sticky top-0 z-20 border-b border-[#E2DDD3]">
              <tr className="bg-[#F6F4EF] text-[#52605C] text-[11px] uppercase font-bold tracking-wider">
                {expandedRowRender && (
                  <th className="px-4 py-3.5 w-10 text-center bg-[#F6F4EF]">
                    <span className="sr-only">{t('table.expandRow')}</span>
                  </th>
                )}
                {columns.map((col, index) => {
                  const isSorted = sortState?.key === col.accessor;
                  const ariaSort = col.sortable
                    ? isSorted
                      ? sortState.direction === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : 'none'
                    : undefined;

                  return (
                    <th
                      key={index}
                      aria-sort={ariaSort}
                      className={`${headPad} bg-[#F6F4EF] align-bottom ${col.minWidth ?? ''} ${col.className ?? ''} ${col.headerNowrap === false ? 'whitespace-normal leading-snug' : 'whitespace-nowrap'}`}
                    >
                      {col.sortable ? (
                        <button
                          type="button"
                          onClick={() => handleSort(col.accessor)}
                          aria-label={
                            isSorted && sortState.direction === 'asc'
                              ? `${col.header} (${t('table.sortDesc')})`
                              : `${col.header} (${t('table.sortAsc')})`
                          }
                          className="inline-flex items-center gap-1.5 uppercase font-bold tracking-wider hover:text-[#14332D] transition-colors cursor-pointer"
                        >
                          <span>{col.header}</span>
                          {isSorted ? (
                            sortState.direction === 'asc' ? (
                              <ArrowUp size={13} className="text-[#14332D]" aria-hidden="true" />
                            ) : (
                              <ArrowDown size={13} className="text-[#14332D]" aria-hidden="true" />
                            )
                          ) : (
                            <ArrowUpDown size={13} className="text-[#6E7B77]" aria-hidden="true" />
                          )}
                        </button>
                      ) : (
                        col.header
                      )}
                    </th>
                  );
                })}
                {hasActions && (
                  <th className={`${headPad} no-print text-center whitespace-nowrap w-24 bg-[#F6F4EF]`}>
                    {t('table.actions')}
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE5]">
              {sortedData.length > 0 ? (
                sortedData.map((row, rowIndex) => {
                  const rowId = String(row.id ?? rowIndex);
                  const isExpanded = !!expandedRows[rowId];
                  const extraRowClass = getRowClassName?.(row) ?? '';

                  return (
                    <React.Fragment key={rowIndex}>
                      <tr
                        onClick={() => {
                          if (expandedRowRender) toggleRow(rowId);
                          else onRowClick?.(row);
                        }}
                        className={`transition-colors duration-150 group ${
                          expandedRowRender || onRowClick
                            ? 'cursor-pointer hover:bg-[#F6F4EF]/80'
                            : 'hover:bg-[#F6F4EF]/50'
                        } ${isExpanded ? 'bg-[#E6EFEA]/40' : 'bg-white'} ${extraRowClass}`}
                      >
                        {expandedRowRender && (
                          <td className="px-4 py-3.5 text-center text-[#6E7B77] group-hover:text-[#14332D] transition-colors">
                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              aria-label={t('table.expandRow')}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleRow(rowId);
                              }}
                              className="p-1 rounded-md hover:bg-[#EFECE5] cursor-pointer"
                            >
                              {isExpanded ? (
                                <ChevronDown size={18} aria-hidden="true" />
                              ) : (
                                <ChevronRight size={18} aria-hidden="true" />
                              )}
                            </button>
                          </td>
                        )}
                        {columns.map((col, colIndex) => (
                          <td
                            key={colIndex}
                            className={`${cellPad} text-[#16221F] font-medium align-top tabular-nums ${col.minWidth ?? ''} ${col.className ?? ''} ${col.nowrap === false ? 'whitespace-normal' : 'whitespace-nowrap'}`}
                          >
                            {col.render ? col.render(row[col.accessor], row) : row[col.accessor]}
                          </td>
                        ))}
                        {hasActions && (
                          <td className={`${cellPad} no-print`} onClick={(e) => e.stopPropagation()}>
                            <div
                              className={`flex justify-center gap-1.5 ${
                                alwaysShowActions
                                  ? 'opacity-100'
                                  : 'opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity duration-200'
                              }`}
                            >
                              {onDetail && (
                                <button
                                  type="button"
                                  onClick={() => onDetail(row)}
                                  aria-label={t('actions.viewDetail')}
                                  className="p-1.5 text-[#52605C] hover:text-[#14332D] hover:bg-[#E6EFEA] rounded-lg transition-colors cursor-pointer"
                                  title={t('actions.viewDetail')}
                                >
                                  <Eye size={16} aria-hidden="true" />
                                </button>
                              )}
                              {onEdit && (
                                <button
                                  type="button"
                                  onClick={() => onEdit(row)}
                                  aria-label={t('actions.edit')}
                                  className="p-1.5 text-[#52605C] hover:text-[#14332D] hover:bg-[#E6EFEA] rounded-lg transition-colors cursor-pointer"
                                  title={t('actions.edit')}
                                >
                                  <Edit2 size={16} aria-hidden="true" />
                                </button>
                              )}
                              {onDelete && (
                                <button
                                  type="button"
                                  onClick={() => onDelete(row)}
                                  aria-label={t('actions.delete')}
                                  className="p-1.5 text-[#52605C] hover:text-[#B43C32] hover:bg-[#FCECEB] rounded-lg transition-colors cursor-pointer"
                                  title={t('actions.delete')}
                                >
                                  <Trash2 size={16} aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                      {isExpanded && expandedRowRender && (
                        <tr className="bg-[#F6F4EF]/40 border-t-0">
                          <td colSpan={totalCols} className="px-6 py-5 border-b border-[#EFECE5]">
                            <div>{expandedRowRender(row)}</div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={totalCols} className="px-6 py-6">
                    <EmptyState
                      compact
                      title={emptyTitle || t('table.noResultsTitle')}
                      description={emptyDescription || t('table.noResultsDescription')}
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {serverSide && (totalPages > 1 || onPageSizeChange) && (
        <div className="no-print p-4 border-t border-[#EFECE5] flex flex-col sm:flex-row items-center justify-between gap-4 sticky bottom-0 bg-white z-20">
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-xs font-semibold text-[#52605C] tabular-nums">
              {t('table.pageOf', { page, totalPages })}
            </span>
            {onPageSizeChange && (
              <label className="flex items-center gap-2 text-xs font-medium text-[#52605C]">
                <select
                  value={pageSize}
                  onChange={(e) => onPageSizeChange(Number(e.target.value))}
                  className="px-2.5 py-1.5 bg-white border border-[#E2DDD3] rounded-lg text-xs font-semibold text-[#16221F] focus:outline-none focus:ring-2 focus:ring-[#14332D]/20 focus:border-[#14332D] cursor-pointer"
                  aria-label={t('table.rowsPerPage')}
                >
                  {pageSizeOptions.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onPageChange?.(page - 1)}
                disabled={page === 1}
                aria-label={t('actions.previous')}
                className="p-1.5 rounded-lg border border-[#E2DDD3] text-[#52605C] hover:bg-[#EFECE5] hover:text-[#16221F] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <ChevronLeft size={16} aria-hidden="true" />
              </button>

              {getPageNumbers().map((num, idx) =>
                num === '...' ? (
                  <span key={idx} className="px-2 text-[#6E7B77] font-bold">
                    ...
                  </span>
                ) : (
                  <button
                    type="button"
                    key={idx}
                    onClick={() => onPageChange?.(num as number)}
                    aria-current={page === num ? 'page' : undefined}
                    className={`min-w-[32px] h-8 flex items-center justify-center rounded-lg text-xs font-semibold tabular-nums transition-all cursor-pointer ${
                      page === num
                        ? 'bg-[#14332D] text-white'
                        : 'text-[#52605C] hover:bg-[#EFECE5]'
                    }`}
                  >
                    {num}
                  </button>
                )
              )}

              <button
                type="button"
                onClick={() => onPageChange?.(page + 1)}
                disabled={page === totalPages}
                aria-label={t('actions.next')}
                className="p-1.5 rounded-lg border border-[#E2DDD3] text-[#52605C] hover:bg-[#EFECE5] hover:text-[#16221F] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DataTable;
