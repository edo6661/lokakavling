import { Building2, Users } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import KelolaPerusahaanAgentTab from './KelolaPerusahaanAgentTab';
import KelolaAgentTab from './KelolaAgentTab';

type AgentPerusahaanTab = 'perusahaan' | 'agent';

const AgentPerusahaan = () => {
  const { t } = useTranslation(['marketing']);
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab: AgentPerusahaanTab =
    searchParams.get('tab') === 'perusahaan' ? 'perusahaan' : 'agent';

  const handleTabChange = (tab: AgentPerusahaanTab) => {
    setSearchParams((prev) => {
      if (tab === 'agent') prev.delete('tab');
      else prev.set('tab', 'perusahaan');
      return prev;
    });
  };

  const tabBar = (
    <div
      className="flex w-fit gap-2 rounded-[12px] border p-1"
      style={{ backgroundColor: 'var(--lk-surface-muted)', borderColor: 'var(--lk-border)' }}
    >
      <button
        type="button"
        onClick={() => handleTabChange('perusahaan')}
        className={`inline-flex cursor-pointer items-center gap-2 rounded-[9px] px-4 py-2 text-sm font-semibold transition-all ${
          activeTab === 'perusahaan'
            ? 'bg-[var(--lk-surface)] text-[var(--lk-primary)] shadow-sm'
            : 'text-[var(--lk-ink-muted)] hover:text-[var(--lk-ink)]'
        }`}
      >
        <Building2 size={16} />
        {t('marketing:agentPerusahaan.tabs.perusahaan')}
      </button>
      <button
        type="button"
        onClick={() => handleTabChange('agent')}
        className={`inline-flex cursor-pointer items-center gap-2 rounded-[9px] px-4 py-2 text-sm font-semibold transition-all ${
          activeTab === 'agent'
            ? 'bg-[var(--lk-surface)] text-[var(--lk-primary)] shadow-sm'
            : 'text-[var(--lk-ink-muted)] hover:text-[var(--lk-ink)]'
        }`}
      >
        <Users size={16} />
        {t('marketing:agentPerusahaan.tabs.agent')}
      </button>
    </div>
  );

  return (
    <div className="space-y-4">
      {tabBar}
      {activeTab === 'perusahaan' ? <KelolaPerusahaanAgentTab /> : <KelolaAgentTab />}
    </div>
  );
};

export default AgentPerusahaan;
