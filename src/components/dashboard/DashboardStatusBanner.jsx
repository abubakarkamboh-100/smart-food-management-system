import { AlertCircle, RefreshCw } from 'lucide-react';
import Button from '../common/Button';

/**
 * Displays loading indicator and/or API error banner with a retry button.
 */
export default function DashboardStatusBanner({
  loading = false,
  error = '',
  onRetry,
  loadingText = 'Loading dashboard data…',
}) {
  if (!loading && !error) return null;

  return (
    <div className="space-y-3 mb-6">
      {loading && (
        <div className="flex items-center gap-3 rounded-xl border border-primary/20 bg-light-green/70 px-4 py-3 text-sm text-dark-green">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent shrink-0" />
          <span>{loadingText}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
            <span>{error}</span>
          </div>
          {onRetry && (
            <Button
              variant="outline"
              size="sm"
              onClick={onRetry}
              className="shrink-0 border-red-300 text-red-700 hover:bg-red-100"
            >
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Retry
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
