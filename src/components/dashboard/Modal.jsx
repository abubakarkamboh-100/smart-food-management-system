import { useEffect } from 'react';
import { X } from 'lucide-react';
import Card from '../common/Card';

export default function Modal({ isOpen, onClose, title, subtitle, children, maxWidth = 'max-w-lg' }) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-dark-green/50 p-4 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dashboard-modal-title"
    >
      <Card className={`relative w-full ${maxWidth} p-6 sm:p-7 shadow-card my-8`}>
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-dark-green/60 hover:bg-light-green hover:text-primary transition-colors"
          aria-label="Close dialog"
        >
          <X className="h-5 w-5" />
        </button>

        {title && (
          <div className="pr-8">
            <h2
              id="dashboard-modal-title"
              className="font-heading text-xl font-bold text-dark-green"
            >
              {title}
            </h2>
            {subtitle && <p className="mt-1 text-sm text-dark-green/70">{subtitle}</p>}
          </div>
        )}

        <div className="mt-5">{children}</div>
      </Card>
    </div>
  );
}
