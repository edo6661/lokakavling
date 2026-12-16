import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Ban } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePermission } from '../../hooks/usePermission';
import { getRoleRedirectPath } from '../../constants/demoAccounts';

interface PermissionGuardProps {
  resource?: string;
  roles?: readonly string[];
  children: ReactNode;
}

const PermissionGuard = ({ resource, roles, children }: PermissionGuardProps) => {
  const { t } = useTranslation('common');
  const { user } = useAuth();
  const { canRead } = usePermission(resource ?? '');
  const homePath = getRoleRedirectPath(user?.role, '/dashboard');

  if (roles && (!user?.role || !roles.includes(user.role))) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 text-center">
        <div className="w-16 h-16 bg-[#FCECEB] border border-[#F2C0BC] rounded-[14px] flex items-center justify-center mb-4">
          <Ban size={32} className="text-[#B43C32]" aria-hidden="true" />
        </div>
        <h2
          className="text-2xl font-bold text-[#16221F] mb-2 tracking-[-0.025em]"
          style={{ fontFamily: 'var(--font-heading)' }}
        >
          {t('accessDenied.title')}
        </h2>
        <p className="text-sm font-medium text-[#52605C] max-w-md mb-6">
          {t('accessDenied.rolesOnly', { roles: roles.join(', ') })}
        </p>
        <Link
          to={homePath}
          className="inline-flex items-center gap-2 rounded-[10px] bg-[#14332D] px-5 py-2.5 text-sm font-semibold text-[#F6F4EF] hover:bg-[#1D473F] transition-colors"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {t('accessDenied.backToDashboard')}
        </Link>
      </div>
    );
  }

  if (resource && !canRead) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 text-center">
        <div className="w-16 h-16 bg-[#FCECEB] border border-[#F2C0BC] rounded-[14px] flex items-center justify-center mb-4">
          <Ban size={32} className="text-[#B43C32]" aria-hidden="true" />
        </div>
        <h2
          className="text-2xl font-bold text-[#16221F] mb-2 tracking-[-0.025em]"
          style={{ fontFamily: 'var(--font-heading)' }}
        >
          {t('accessDenied.title')}
        </h2>
        <p className="text-sm font-medium text-[#52605C] max-w-md mb-6">
          {t('accessDenied.noModulePermission', { module: resource.replace(/_/g, ' ') })}
        </p>
        <Link
          to={homePath}
          className="inline-flex items-center gap-2 rounded-[10px] bg-[#14332D] px-5 py-2.5 text-sm font-semibold text-[#F6F4EF] hover:bg-[#1D473F] transition-colors"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {t('accessDenied.backToDashboard')}
        </Link>
      </div>
    );
  }

  return <>{children}</>;
};

export default PermissionGuard;
