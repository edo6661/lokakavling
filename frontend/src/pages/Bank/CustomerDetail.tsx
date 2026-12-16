import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useGetCustomerById } from '../../hooks/queries/useCustomer';
import type { CustomerData } from '../../services/customer.service';
import PageLoader from '../PageLoader';
import { User, FileText, Download, Building2, Briefcase, Phone, Mail, MapPin } from 'lucide-react';
import BuktiFileThumbnail from '../../components/shared/BuktiFileThumbnail';
import FilePreviewModal from '../../components/shared/FilePreviewModal';
import { storage } from '../../utils/storage';
import { useState } from 'react';
import JSZip from 'jszip';
import { useToast } from '../../context/ToastContext';

type DokumenLainnyaItem = NonNullable<CustomerData['dokumenLainnya']>[number];
type DownloadDocItem = { url: string; name: string };

const fileUrlsList = (fileUrl: DokumenLainnyaItem['fileUrl']): string[] => {
  if (Array.isArray(fileUrl)) return fileUrl.filter(Boolean);
  return fileUrl ? [fileUrl] : [];
};

const CustomerDetail = () => {
  const { t } = useTranslation(['customer', 'common']);
  const toast = useToast();
  const { id } = useParams<{ id: string }>();
  const { data: customer, isLoading } = useGetCustomerById(id!);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [, setIsDownloading] = useState(false);
  if (isLoading) return <PageLoader />;
  if (!customer) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
        <h2 className="text-2xl font-bold text-[var(--lk-ink)]">{t('customer:detail.notFoundTitle')}</h2>
        <p className="mt-2 text-[var(--lk-ink-muted)]">{t('customer:detail.notFoundDesc')}</p>
      </div>
    );
  }
  const getDownloadUrl = (url: string) => {
    if (!url) return '';
    const parts = url.split('/upload/');
    if (parts.length === 2) {
      return `${parts[0]}/upload/fl_attachment/${parts[1]}`;
    }
    return url;
  };
  const handleDownloadSingle = async (url: string, name: string) => {
    try {
      const token = storage.getToken();
      const targetUrl = getDownloadUrl(url);
      const response = await fetch(targetUrl, {
        headers: !targetUrl.startsWith('http') && token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      const ext = url.split('.').pop()?.split(/[#?]/)[0] || 'file';
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = `${name.replace(/[^a-zA-Z0-9._-]/g, '_')}.${ext}`;
      a.click();
      URL.revokeObjectURL(objectUrl);
    } catch {
      toast.error(t('common:errors.unexpected'));
    }
  };
  const handleDownloadAll = async () => {
    const docs: DownloadDocItem[] = [];
    if (customer.fileKtp) docs.push({ url: customer.fileKtp, name: 'KTP' });
    if (customer.fileKk) docs.push({ url: customer.fileKk, name: 'KK' });
    if (customer.fileNpwp) docs.push({ url: customer.fileNpwp, name: 'NPWP' });
    if (customer.dokumenLainnya) {
      customer.dokumenLainnya.forEach((doc) => {
        const urls = fileUrlsList(doc.fileUrl);
        urls.forEach((url, i) => {
          const suffix = urls.length > 1 ? `_${i + 1}` : '';
          docs.push({ url, name: `${doc.nama}${suffix}` });
        });
      });
    }

    if (docs.length === 0) {
      toast.info(t('customer:detail.noDocsToDownload'));
      return;
    }

    setIsDownloading(true);

    try {
      const zip = new JSZip();
      const folderName = customer.nama.replace(/[^a-zA-Z0-9]/g, '_');
      const folder = zip.folder(folderName)!;
      const token = storage.getToken();

      await Promise.all(
        docs.map(async (doc) => {
          try {
            const response = await fetch(doc.url, {
              headers: !doc.url.startsWith('http') && token ? { Authorization: `Bearer ${token}` } : {},
            });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const blob = await response.blob();
            const extension = doc.url.split('.').pop()?.split(/[#?]/)[0] || 'jpg';
            const cleanFileName = `${doc.name}.${extension}`;
            folder.file(cleanFileName, blob);
          } catch (err) {
            console.error(`Gagal mengunduh: ${doc.name}`, err);
          }
        })
      );

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const zipUrl = window.URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = zipUrl;
      link.download = `Berkas_${folderName}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(zipUrl);
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col items-start justify-between gap-6 rounded-[14px] bg-[var(--lk-primary)] p-6 text-white md:flex-row md:items-center md:p-8">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-[14px] bg-white/15 text-white">
            <User size={32} />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-[-0.025em] text-white md:text-3xl">{customer.nama}</h1>
            <p className="mt-1 font-mono text-sm text-[#CBD7D3]">
              {t('customer:detail.nikLabel', { nik: customer.nikKtp })}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDownloadAll}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-white px-6 py-3 text-sm font-semibold text-[var(--lk-primary)] transition-colors hover:bg-[var(--lk-surface-muted)] md:w-auto"
        >
          <Download size={18} /> {t('customer:detail.downloadAllBtn')}
        </button>
      </div>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="space-y-6 md:col-span-1">
          <div
            className="rounded-[14px] border bg-[var(--lk-surface)] p-5"
            style={{ borderColor: 'var(--lk-border)' }}
          >
            <h3
              className="mb-4 flex items-center gap-2 border-b pb-3 text-xs font-bold uppercase tracking-wider text-[var(--lk-ink-muted)]"
              style={{ borderColor: 'var(--lk-border)' }}
            >
              <User size={14} className="text-[var(--lk-primary)]" /> {t('customer:detail.personalInfo')}
            </h3>
            <div className="space-y-4">
              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--lk-ink-subtle)]">
                  <Phone size={12} /> {t('customer:detail.phone')}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[var(--lk-ink)]">{customer.noHp || '-'}</p>
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--lk-ink-subtle)]">
                  <Mail size={12} /> {t('customer:detail.email')}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[var(--lk-ink)]">{customer.email || '-'}</p>
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--lk-ink-subtle)]">
                  <Briefcase size={12} /> {t('customer:detail.job')}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[var(--lk-ink)]">{customer.pekerjaan || '-'}</p>
              </div>
              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--lk-ink-subtle)]">
                  <Building2 size={12} /> {t('customer:detail.company')}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[var(--lk-ink)]">{customer.perusahaan || '-'}</p>
              </div>
              <div className="border-t pt-2" style={{ borderColor: 'var(--lk-border)' }}>
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--lk-ink-subtle)]">
                  <MapPin size={12} /> {t('customer:detail.addressKtp')}
                </p>
                <p className="mt-1 text-sm font-medium leading-relaxed text-[var(--lk-ink)]">{customer.alamatKtp}</p>
              </div>
            </div>
          </div>
        </div>
        <div
          className="rounded-[14px] border bg-[var(--lk-surface)] p-6 md:col-span-2"
          style={{ borderColor: 'var(--lk-border)' }}
        >
          <h3
            className="mb-5 flex items-center gap-2 border-b pb-3 text-sm font-bold text-[var(--lk-ink)]"
            style={{ borderColor: 'var(--lk-border)' }}
          >
            <FileText size={18} className="text-[var(--lk-primary)]" /> {t('customer:detail.kprDocsTitle')}
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { label: t('customer:detail.docKtp'), url: customer.fileKtp },
              { label: t('customer:detail.docKk'), url: customer.fileKk },
              { label: t('customer:detail.docNpwp'), url: customer.fileNpwp },
            ].map((doc, idx) => (
              <div
                key={idx}
                className="group relative flex flex-col rounded-[12px] border p-3"
                style={{ backgroundColor: 'var(--lk-surface-muted)', borderColor: 'var(--lk-border)' }}
              >
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[var(--lk-ink-muted)]">
                  {doc.label}
                </p>
                {doc.url ? (
                  <BuktiFileThumbnail
                    url={doc.url}
                    onClick={() => setPreviewImage(doc.url!)}
                    alt={doc.label}
                    className="aspect-4/3 w-full"
                  />
                ) : (
                  <div className="flex aspect-4/3 w-full items-center justify-center overflow-hidden rounded-[10px] border-2 border-dashed border-[var(--lk-border)] bg-[var(--lk-surface-muted)]">
                    <span className="text-[11px] font-semibold italic text-[var(--lk-ink-subtle)]">
                      {t('customer:detail.notUploaded')}
                    </span>
                  </div>
                )}
                {doc.url && (
                  <button
                    type="button"
                    onClick={() => handleDownloadSingle(doc.url!, doc.label)}
                    className="mt-3 w-full rounded-[8px] border py-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-[var(--lk-primary)] transition-colors hover:opacity-85 cursor-pointer"
                    style={{ backgroundColor: 'var(--lk-primary-soft)', borderColor: 'var(--lk-border)' }}
                  >
                    {t('customer:detail.downloadFile')}
                  </button>
                )}
              </div>
            ))}
            {customer.dokumenLainnya
              ?.flatMap((doc) =>
                fileUrlsList(doc.fileUrl).map((fileUrl, i) => ({ doc, fileUrl, key: `${doc.id}-${i}` })),
              )
              .map(({ doc, fileUrl, key }) => (
                <div
                  key={key}
                  className="group relative flex flex-col rounded-[12px] border p-3"
                  style={{ backgroundColor: 'var(--lk-surface-muted)', borderColor: 'var(--lk-border)' }}
                >
                  <p
                    className="mb-2 truncate text-[11px] font-bold uppercase tracking-wider text-[var(--lk-ink-muted)]"
                    title={doc.nama}
                  >
                    {doc.nama}
                  </p>
                  <BuktiFileThumbnail
                    url={fileUrl}
                    onClick={() => setPreviewImage(fileUrl)}
                    alt={doc.nama}
                    className="aspect-4/3 w-full"
                  />
                  <button
                    type="button"
                    onClick={() => handleDownloadSingle(fileUrl, doc.nama)}
                    className="mt-3 w-full rounded-[8px] border py-1.5 text-center text-[11px] font-semibold uppercase tracking-wider text-[var(--lk-primary)] transition-colors hover:opacity-85 cursor-pointer"
                    style={{ backgroundColor: 'var(--lk-primary-soft)', borderColor: 'var(--lk-border)' }}
                  >
                    {t('customer:detail.downloadFile')}
                  </button>
                </div>
              ))}
          </div>
        </div>
      </div>
      <FilePreviewModal
        isOpen={!!previewImage}
        onClose={() => setPreviewImage(null)}
        url={previewImage}
        title={t('customer:detail.previewTitle')}
      />
    </div>
  );
};
export default CustomerDetail;