/**
 * MatchingResearchPanel — Part 4
 * Displays algorithm comparison results from /api/analytics/matching-comparison.
 */
import { useCallback, useEffect, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { GitCompare, Info, RefreshCw, Download } from 'lucide-react';
import { analytics as analyticsApi, reports as reportsApi } from '../../services/api';
import DashboardStatusBanner from '../dashboard/DashboardStatusBanner';
import Card from './Card';

export default function MatchingResearchPanel() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await analyticsApi.matchingComparison();
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load matching comparison.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleDownload = async (format) => {
    setDownloading(true);
    try { await reportsApi.download('matching-comparison', format); }
    catch (err) { alert(`Download failed: ${err.message}`); }
    finally { setDownloading(false); }
  };

  const compChart = data ? [
    { metric: 'Success Rate %', Baseline: data.baseline.matching_success_rate_pct, Proposed: data.proposed.matching_success_rate_pct },
    { metric: 'Qty Compat %', Baseline: data.baseline.avg_quantity_compatibility_pct || 0, Proposed: data.proposed.avg_quantity_compatibility_pct || 0 },
    { metric: 'Urgency %', Baseline: data.baseline.avg_urgency_suitability_pct || 0, Proposed: data.proposed.avg_urgency_suitability_pct || 0 },
    { metric: 'Donation Rate %', Baseline: data.baseline.successful_donation_rate_pct, Proposed: data.proposed.successful_donation_rate_pct },
  ] : [];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GitCompare className="text-green-700 w-5 h-5" />
          <h3 className="font-semibold text-gray-800">Smart Matching Algorithm Research</h3>
        </div>
        <button onClick={load} className="flex items-center gap-1 text-sm text-green-700 hover:text-green-900 font-medium">
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      <DashboardStatusBanner loading={loading} error={error} onRetry={load} />

      {!loading && !error && data && (
        <>
          {/* Methodology Note */}
          <div className="flex items-start gap-2 bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm">
            <Info className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium text-blue-800">Research Methodology</p>
              <p className="text-gray-500 text-xs mt-1">{data.methodology_note}</p>
              <p className="text-gray-400 text-xs mt-1">
                {data.scenarios_evaluated} scenarios evaluated · {data.verified_ngos_count} verified NGOs
                {!data.is_ml_model && ' · Rule-based multi-criteria scoring (not AI/ML)'}
              </p>
            </div>
          </div>

          {/* Summary Comparison Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[data.baseline, data.proposed].map((algo, i) => (
              <div key={i} className={`rounded-xl border p-4 ${i === 1 ? 'bg-green-50 border-green-200' : 'bg-gray-50 border-gray-200'}`}>
                <h4 className={`font-semibold text-sm mb-3 ${i === 1 ? 'text-green-700' : 'text-gray-600'}`}>
                  {i === 1 ? '✓ Proposed: ' : 'Baseline: '}{algo.name}
                </h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-500">Matching Success Rate</span>
                    <span className="font-semibold text-gray-800">{algo.matching_success_rate_pct}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Avg Distance</span>
                    <span className="font-semibold text-gray-800">{algo.avg_distance_km ?? 'N/A'} km</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Qty Compatibility</span>
                    <span className="font-semibold text-gray-800">{algo.avg_quantity_compatibility_pct ?? 'N/A'}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Urgency Suitability</span>
                    <span className="font-semibold text-gray-800">{algo.avg_urgency_suitability_pct ?? 'N/A'}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Actual Donation Rate</span>
                    <span className="font-semibold text-gray-800">{algo.successful_donation_rate_pct}%</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Bar Chart Comparison */}
          {compChart.length > 0 && (
            <Card>
              <h4 className="font-semibold text-gray-800 mb-4">Algorithm Comparison (Radar View)</h4>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={compChart} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E9F5EC" />
                  <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => `${v}%`} />
                  <Legend />
                  <Bar dataKey="Baseline" fill="#94A3B8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Proposed" fill="#176B45" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          )}

          {/* Per-listing table */}
          {data.per_listing_comparison?.length > 0 && (
            <Card>
              <h4 className="font-semibold text-gray-800 mb-3">Per-Listing Comparison</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-green-100 text-gray-600">
                      <th className="text-left py-2 font-medium">Food Item</th>
                      <th className="text-left py-2 font-medium">Category</th>
                      <th className="text-left py-2 font-medium">Baseline NGO</th>
                      <th className="text-right py-2 font-medium">B.Score</th>
                      <th className="text-left py-2 font-medium">Proposed NGO</th>
                      <th className="text-right py-2 font-medium">P.Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.per_listing_comparison.slice(0, 20).map((row) => (
                      <tr key={row.surplus_id} className="border-b border-gray-50 hover:bg-green-50">
                        <td className="py-1.5 font-medium text-gray-800">{row.food_name}</td>
                        <td className="py-1.5 text-gray-500">{row.category}</td>
                        <td className="py-1.5 text-gray-600">{row.baseline_top_ngo || '—'}</td>
                        <td className="py-1.5 text-right text-gray-600">{row.baseline_score}</td>
                        <td className="py-1.5 text-gray-600">{row.weighted_top_ngo || '—'}</td>
                        <td className="py-1.5 text-right font-semibold text-green-700">{row.weighted_score}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* Download */}
          <div className="flex gap-3">
            <button onClick={() => handleDownload('csv')} disabled={downloading}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-green-700 text-white text-sm font-medium hover:bg-green-800 disabled:opacity-50">
              <Download className="w-4 h-4" />{downloading ? 'Downloading…' : 'CSV Report'}
            </button>
            <button onClick={() => handleDownload('pdf')} disabled={downloading}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-orange-500 text-white text-sm font-medium hover:bg-orange-600 disabled:opacity-50">
              <Download className="w-4 h-4" />{downloading ? 'Downloading…' : 'PDF Report'}
            </button>
          </div>
        </>
      )}

      {!loading && !error && data?.scenarios_evaluated === 0 && (
        <div className="text-center py-8 text-gray-400 text-sm">
          <GitCompare className="w-10 h-10 mx-auto mb-2 opacity-30" />
          No active surplus listings available for comparison.
        </div>
      )}
    </div>
  );
}
