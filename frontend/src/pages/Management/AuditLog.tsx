/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo, useState } from 'react';
import { History, PlusCircle, Edit, Trash2, Eye, RotateCcw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import DataTable from '../../components/shared/DataTable';
import Modal from '../../components/shared/Modal';
import QueryErrorState from '../../components/shared/QueryErrorState';
import EmptyState from '../../components/shared/EmptyState';
import { useGetAuditLogs } from '../../hooks/queries/useAuditLog';
import { formatCurrencyIdr, formatDateTimeLocale } from '../../utils/i18nFormatters';

interface FlatEntry {
  key: string;
  value: unknown;
}

const flattenObject = (ob: unknown, prefix = ''): FlatEntry[] => {
  let result: FlatEntry[] = [];
  if (ob === null || ob === undefined) return result;

  if (Array.isArray(ob)) {
    if (ob.length === 0) return result;
    const hasObject = ob.some((item) => item !== null && typeof item === 'object' && !(item instanceof Date));
    if (!hasObject) {
      result.push({ key: prefix.replace(/\.$/, '') || 'items', value: ob.join(', ') });
      return result;
    }
    ob.forEach((item, index) => {
      if (item !== null && typeof item === 'object' && !(item instanceof Date)) {
        result = result.concat(flattenObject(item, `${prefix}[${index}].`));
      } else {
        result.push({ key: `${prefix}[${index}]`, value: item });
      }
    });
    return result;
  }

  if (typeof ob !== 'object' || ob instanceof Date) {
    result.push({ key: prefix.replace(/\.$/, '') || 'value', value: ob });
    return result;
  }

  for (const [key, value] of Object.entries(ob as Record<string, unknown>)) {
    if (value === null || value === undefined) continue;
    if (Array.isArray(value)) {
      result = result.concat(flattenObject(value, `${prefix}${key}`));
    } else if (typeof value === 'object' && !(value instanceof Date)) {
      result = result.concat(flattenObject(value, `${prefix}${key}.`));
    } else {
      result.push({ key: `${prefix}${key}`, value });
    }
  }
  return result;
};

const CURRENCY_KEYWORDS = [
  'harga',
  'nominal',
  'biaya',
  'fee',
  'plafon',
  'diskon',
  'dp',
  'njop',
  'ppn',
  'pph',
  'bphtb',
  'uping',
  'jumlah',
  'total',
];

function AuditDiffPanel({ row }: { row: any }) {
  const { t, i18n } = useTranslation(['management', 'enums']);
  const lang = i18n.language?.startsWith('en') ? 'en' : 'id';
  const [showAllFields, setShowAllFields] = useState(false);

  const formatValue = (key: string, value: unknown): string => {
    if (value === null || value === undefined || value === '') return t('management:diff.empty', { defaultValue: '-' });
    if (typeof value === 'boolean') return value ? t('management:auditLog.diff.yes') : t('management:auditLog.diff.no');

    const lowerKey = key.toLowerCase();
    const isCurrency = CURRENCY_KEYWORDS.some((kw) => lowerKey.includes(kw)) && !lowerKey.includes('id');

    if (isCurrency && typeof value !== 'boolean' && !Number.isNaN(Number(value))) {
      return formatCurrencyIdr(Number(value));
    }

    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2})?/.test(value)) {
      return formatDateTimeLocale(value, lang);
    }

    if (typeof value === 'object') {
      try {
        return JSON.stringify(value);
      } catch {
        return String(value);
      }
    }

    return String(value);
  };

  const changes = row?.changes || {};
  const action = String(row?.action || '').toUpperCase();

  const beforeSource = changes.before ?? null;
  const afterSource =
    changes.after ??
    changes.input_raw ??
    (!changes.before && !changes.after && Object.keys(changes).length > 0 ? changes : null);

  const flatBefore = useMemo(() => flattenObject(beforeSource), [beforeSource]);
  const flatAfter = useMemo(() => flattenObject(afterSource), [afterSource]);

  if (action === 'UPDATE' && (flatBefore.length > 0 || flatAfter.length > 0)) {
    const beforeMap = new Map(flatBefore.map((f) => [f.key, f.value]));
    const afterMap = new Map(flatAfter.map((f) => [f.key, f.value]));
    const allKeys = Array.from(new Set([...beforeMap.keys(), ...afterMap.keys()]));

    const diffRows = allKeys.map((key) => {
      const oldVal = beforeMap.get(key);
      const newVal = afterMap.get(key);
      const changed = String(oldVal ?? '') !== String(newVal ?? '');
      return { key, oldVal, newVal, changed };
    });

    const visibleRows = showAllFields ? diffRows : diffRows.filter((r) => r.changed);

    return (
      <div className="p-4 sm:p-5 bg-[#F6F4EF] rounded-[12px] border border-[#E2DDD3] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E2DDD3]">
          <div className="flex items-center gap-2">
            <History size={16} className="text-[#14332D]" aria-hidden="true" />
            <h4 className="text-xs font-bold text-[#16221F] uppercase tracking-wider">
              {t('management:auditLog.diff.title')}
            </h4>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#EAF2F8] text-[#23537D] border border-[#BDD6EA]">
              {t('management:auditLog.diff.updateBadge')}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowAllFields((prev) => !prev)}
            className="text-xs font-semibold text-[#14332D] hover:underline cursor-pointer"
          >
            {showAllFields
              ? t('management:auditLog.diff.showChangedOnly')
              : t('management:auditLog.diff.showAllFields')}
          </button>
        </div>

        {visibleRows.length === 0 ? (
          <p className="text-xs text-[#52605C] py-2">{t('management:auditLog.diff.noDiffChanges')}</p>
        ) : (
          <div className="overflow-x-auto bg-white rounded-[10px] border border-[#E2DDD3]">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-[#F6F4EF] border-b border-[#E2DDD3] text-[11px] font-bold text-[#52605C] uppercase tracking-wider">
                  <th className="px-3 py-2.5">{t('management:auditLog.diff.colField')}</th>
                  <th className="px-3 py-2.5">{t('management:auditLog.diff.colBefore')}</th>
                  <th className="px-3 py-2.5">{t('management:auditLog.diff.colAfter')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFECE5]">
                {visibleRows.map((item) => (
                  <tr
                    key={item.key}
                    className={item.changed ? 'bg-[#FEF4E6]/50' : ''}
                  >
                    <td className="px-3 py-2 font-mono font-semibold text-[#16221F] whitespace-nowrap">
                      {item.key}
                    </td>
                    <td className="px-3 py-2 font-mono text-[#B43C32] break-all">
                      {formatValue(item.key, item.oldVal)}
                    </td>
                    <td className="px-3 py-2 font-mono font-semibold text-[#1B6B4F] break-all">
                      {formatValue(item.key, item.newVal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  const singleEntries = action === 'DELETE' ? flatBefore : flatAfter;
  const isDelete = action === 'DELETE';

  return (
    <div className="p-4 sm:p-5 bg-[#F6F4EF] rounded-[12px] border border-[#E2DDD3] space-y-3">
      <div className="flex flex-wrap items-center gap-2 pb-2.5 border-b border-[#E2DDD3]">
        <History size={16} className="text-[#14332D]" aria-hidden="true" />
        <h4 className="text-xs font-bold text-[#16221F] uppercase tracking-wider">
          {t('management:auditLog.diff.title')}
        </h4>
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
            isDelete
              ? 'bg-[#FCECEB] text-[#B43C32] border-[#F2C0BC]'
              : 'bg-[#E8F5EE] text-[#1B6B4F] border-[#B8DFCA]'
          }`}
        >
          {isDelete
            ? t('management:auditLog.diff.deleteBadge')
            : t('management:auditLog.diff.createBadge')}
        </span>
      </div>

      {singleEntries.length === 0 ? (
        <p className="text-xs text-[#52605C] py-2">{t('management:auditLog.diff.noDataRecorded')}</p>
      ) : (
        <div className="overflow-x-auto bg-white rounded-[10px] border border-[#E2DDD3]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#F6F4EF] border-b border-[#E2DDD3] text-[11px] font-bold text-[#52605C] uppercase tracking-wider">
                <th className="px-3 py-2.5">{t('management:auditLog.diff.colField')}</th>
                <th className="px-3 py-2.5">{t('management:auditLog.diff.colValue')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE5]">
              {singleEntries.map((item, idx) => (
                <tr key={`${item.key}-${idx}`}>
                  <td className="px-3 py-2 font-mono font-semibold text-[#16221F] whitespace-nowrap">
                    {item.key}
                  </td>
                  <td
                    className={`px-3 py-2 font-mono break-all ${
                      isDelete ? 'text-[#B43C32]' : 'text-[#1B6B4F] font-semibold'
                    }`}
                  >
                    {formatValue(item.key, item.value)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const AuditLog = () => {
  const { t, i18n } = useTranslation(['management', 'enums', 'common']);
  const lang = i18n.language?.startsWith('en') ? 'en' : 'id';

  const { data: logs = [], isLoading, isError, refetch } = useGetAuditLogs({ limit: 200 });
  const [moduleFilter, setModuleFilter] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [detailLog, setDetailLog] = useState<any | null>(null);

  const moduleOptions = useMemo(() => {
    const names = Array.from(new Set((logs as any[]).map((l) => l.entityName).filter(Boolean)));
    return names.sort();
  }, [logs]);

  const filteredLogs = useMemo(() => {
    return (logs as any[]).filter((row) => {
      if (moduleFilter && row.entityName !== moduleFilter) return false;
      if (actionFilter && row.action !== actionFilter) return false;
      if (searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        const hay = `${row.username ?? ''} ${row.entityName ?? ''} ${row.entityId ?? ''} ${row.action ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, moduleFilter, actionFilter, searchTerm]);

  const columns = [
    {
      header: t('management:auditLog.cols.time'),
      accessor: 'createdAt',
      sortable: true,
      render: (val: string) => (
        <span className="tabular-nums text-xs text-[#52605C] font-medium">
          {formatDateTimeLocale(val, lang)}
        </span>
      ),
    },
    {
      header: t('management:auditLog.cols.user'),
      accessor: 'username',
      sortable: true,
      render: (val: string) => (
        <span className="font-bold text-[#16221F]">{val || '-'}</span>
      ),
    },
    {
      header: t('management:auditLog.cols.module'),
      accessor: 'entityName',
      sortable: true,
      render: (val: string) => (
        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EFECE5] text-[#16221F] border border-[#E2DDD3]">
          {val}
        </span>
      ),
    },
    {
      header: t('management:auditLog.cols.entityId'),
      accessor: 'entityId',
      render: (val: string) => (
        <span className="font-mono text-xs bg-[#F6F4EF] border border-[#E2DDD3] px-2 py-0.5 rounded font-semibold text-[#14332D]">
          {val}
        </span>
      ),
    },
    {
      header: t('management:auditLog.cols.action'),
      accessor: 'action',
      sortable: true,
      render: (val: string) => {
        const label = t(`enums:auditAction.${val}`, { defaultValue: val });
        if (val === 'CREATE') {
          return (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1B6B4F] bg-[#E8F5EE] px-2.5 py-0.5 rounded-full border border-[#B8DFCA]">
              <PlusCircle size={12} aria-hidden="true" /> {label}
            </span>
          );
        }
        if (val === 'UPDATE') {
          return (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#23537D] bg-[#EAF2F8] px-2.5 py-0.5 rounded-full border border-[#BDD6EA]">
              <Edit size={12} aria-hidden="true" /> {label}
            </span>
          );
        }
        if (val === 'DELETE') {
          return (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#B43C32] bg-[#FCECEB] px-2.5 py-0.5 rounded-full border border-[#F2C0BC]">
              <Trash2 size={12} aria-hidden="true" /> {label}
            </span>
          );
        }
        return label;
      },
    },
  ];

  if (isError) {
    return (
      <div className="max-w-[1600px] mx-auto py-8">
        <QueryErrorState onRetry={() => refetch()} />
      </div>
    );
  }

  return (
    <div className="max-w-[1600px] mx-auto space-y-6">
      <div className="bg-white rounded-[14px] border border-[#E2DDD3] px-5 py-4">
        <h1 className="font-heading text-xl sm:text-2xl font-bold text-[#16221F] tracking-tight">
          {t('management:auditLog.title')}
        </h1>
        <p className="text-xs sm:text-sm text-[#52605C] mt-0.5 font-medium">
          {t('management:auditLog.subtitle')}
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-[14px] border border-[#E2DDD3] p-4 sm:p-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label
              htmlFor="audit-filter-module"
              className="block text-[11px] font-bold text-[#52605C] uppercase tracking-wider mb-1.5"
            >
              {t('management:auditLog.filters.moduleLabel')}
            </label>
            <select
              id="audit-filter-module"
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-[#E2DDD3] rounded-[10px] text-sm font-medium text-[#16221F] focus:outline-none focus:ring-2 focus:ring-[#14332D]/15 focus:border-[#14332D]"
            >
              <option value="">{t('management:auditLog.filters.allModules')}</option>
              {moduleOptions.map((mod) => (
                <option key={mod} value={mod}>
                  {mod}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="audit-filter-action"
              className="block text-[11px] font-bold text-[#52605C] uppercase tracking-wider mb-1.5"
            >
              {t('management:auditLog.filters.actionLabel')}
            </label>
            <select
              id="audit-filter-action"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-white border border-[#E2DDD3] rounded-[10px] text-sm font-medium text-[#16221F] focus:outline-none focus:ring-2 focus:ring-[#14332D]/15 focus:border-[#14332D]"
            >
              <option value="">{t('management:auditLog.filters.allActions')}</option>
              <option value="CREATE">{t('enums:auditAction.CREATE')}</option>
              <option value="UPDATE">{t('enums:auditAction.UPDATE')}</option>
              <option value="DELETE">{t('enums:auditAction.DELETE')}</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            {(moduleFilter || actionFilter || searchTerm) && (
              <button
                type="button"
                onClick={() => {
                  setModuleFilter('');
                  setActionFilter('');
                  setSearchTerm('');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#16221F] bg-[#F6F4EF] hover:bg-[#EFECE5] border border-[#E2DDD3] rounded-[10px] transition-colors cursor-pointer"
              >
                <RotateCcw size={14} aria-hidden="true" />
                {t('management:auditLog.filters.reset')}
              </button>
            )}
          </div>
        </div>
      </div>

      {!isLoading && filteredLogs.length === 0 ? (
        <div className="bg-white rounded-[14px] border border-[#E2DDD3] p-8">
          <EmptyState
            icon={Eye}
            title={t('management:auditLog.emptyTitle')}
            description={t('management:auditLog.emptyDesc')}
          />
        </div>
      ) : (
        <DataTable
          title={t('management:auditLog.title')}
          columns={columns}
          data={filteredLogs}
          isLoading={isLoading}
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          searchPlaceholder={t('management:auditLog.filters.searchPlaceholder')}
          onDetail={(item) => setDetailLog(item)}
          expandedRowRender={(row) => <AuditDiffPanel row={row} />}
          alwaysShowActions
        />
      )}

      <Modal
        isOpen={Boolean(detailLog)}
        onClose={() => setDetailLog(null)}
        title={
          detailLog
            ? `${detailLog.entityName} · ${detailLog.entityId}`
            : t('management:auditLog.diff.title')
        }
        size="lg"
      >
        {detailLog && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-[#F6F4EF] p-3.5 rounded-[12px] border border-[#E2DDD3]">
              <div>
                <p className="text-[#52605C] font-semibold">{t('management:auditLog.cols.user')}</p>
                <p className="font-bold text-[#16221F] mt-0.5">{detailLog.username || '-'}</p>
              </div>
              <div>
                <p className="text-[#52605C] font-semibold">{t('management:auditLog.cols.module')}</p>
                <p className="font-bold text-[#16221F] mt-0.5">{detailLog.entityName}</p>
              </div>
              <div>
                <p className="text-[#52605C] font-semibold">{t('management:auditLog.cols.action')}</p>
                <p className="font-bold text-[#16221F] mt-0.5">
                  {t(`enums:auditAction.${detailLog.action}`, { defaultValue: detailLog.action })}
                </p>
              </div>
              <div>
                <p className="text-[#52605C] font-semibold">{t('management:auditLog.cols.time')}</p>
                <p className="font-bold text-[#16221F] tabular-nums mt-0.5">
                  {formatDateTimeLocale(detailLog.createdAt, lang)}
                </p>
              </div>
            </div>

            <AuditDiffPanel row={detailLog} />

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setDetailLog(null)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#14332D] hover:bg-[#1D473F] rounded-[10px] cursor-pointer"
              >
                {t('common:actions.close')}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AuditLog;
