import { useToast } from '@/design-system';
import { useT } from '@/i18n';
import type { DownloadFile } from '@/services/domain';
import { useVoucherPdf } from '@/services/queries';
import { messages } from '../../i18n';

/** Hands a downloaded file to the browser (a temporary object URL behind a download link). */
export function saveFile({ blob, fileName }: DownloadFile) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** «Bon (PDF)» (TR-06): downloads the voucher; a failure is a toast, never an alert(). */
export function useVoucherDownload() {
  const pdf = useVoucherPdf();
  const toast = useToast();
  const t = useT(messages);
  const download = (tripId: string) =>
    pdf.mutate(tripId, {
      onSuccess: saveFile,
      onError: (e) => toast.show(e.message || t('voucher.error')),
    });
  return { download, pending: pdf.isPending ? pdf.variables : undefined };
}
