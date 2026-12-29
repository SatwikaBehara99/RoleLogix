import { useEffect, useState } from 'react';
import { Download, Loader2, AlertTriangle } from 'lucide-react';
import { apiFetchBlob } from '../../lib/api';
import type { Resume } from '../../types';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function PdfPreviewModal({
  resume,
  onClose,
}: {
  resume: Resume | null;
  onClose: () => void;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!resume) {
      setBlobUrl(null);
      setError(null);
      return;
    }

    let active = true;
    let createdUrl: string | null = null;

    async function loadPdf() {
      if (!resume) return;
      setLoading(true);
      setError(null);
      try {
        const blob = await apiFetchBlob(`/resumes/${resume._id}/file`);
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setBlobUrl(createdUrl);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : 'Unable to load PDF preview.'
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadPdf();

    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [resume]);

  const handleDownload = async () => {
    if (!resume) return;
    try {
      const blob = await apiFetchBlob(`/resumes/${resume._id}/file?download=1`);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = resume.originalFileName || `${resume.title}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to download PDF.');
    }
  };

  return (
    <Modal
      isOpen={Boolean(resume)}
      onClose={onClose}
      title={resume ? `${resume.title} (${resume.versionLabel})` : 'PDF Preview'}
      subtitle={resume ? `${resume.originalFileName} • v${resume.versionNumber}` : ''}
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-slate-400">
            Read-only preview of archived version v{resume?.versionNumber}
          </p>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={() => void handleDownload()}
          >
            Download PDF
          </Button>
        </div>

        <div className="flex h-[65vh] items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
          {loading && (
            <div className="flex flex-col items-center gap-2 text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-400" />
              <span className="text-sm">Loading PDF preview...</span>
            </div>
          )}
          {!loading && error && (
            <div className="flex max-w-md flex-col items-center gap-2 px-6 text-center text-rose-300">
              <AlertTriangle className="h-7 w-7 text-rose-400" />
              <p className="text-sm font-medium">{error}</p>
            </div>
          )}
          {!loading && !error && blobUrl && (
            <iframe
              src={blobUrl}
              title={resume?.title || 'Resume PDF Preview'}
              className="h-full w-full"
            />
          )}
        </div>
      </div>
    </Modal>
  );
}
