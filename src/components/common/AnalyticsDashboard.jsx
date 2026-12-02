/**
 * AnalyticsDashboard — Part 4
 * Full analytics view wired to real PostgreSQL API data.
 * No hardcoded arrays; all metrics come from /api/analytics/overview.
 */
import { useCallback, useEffect, useState } from 'react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, Tooltip,
  XAxis, YAxis, CartesianGrid, Legend, ResponsiveContainer,
} from 'recharts';
import {
  BarChart3, Calendar, Download, RefreshCw, TrendingUp, Users,
  Package, HeartHandshake, Truck, AlertTriangle,
} from 'lucide-react';
import { analytics as analyticsApi, reports as reportsApi } from '../../services/api';
import DashboardStatusBanner from '../dashboard/DashboardStatusBanner';
import StatCard from './StatCard';
import Card from './Card';
import Button from './Button';

const PERIODS = [
  { label: 'All Time', value: 'all' },
  { label: 'Today', value: 'daily' },
  { label: 'This Week', value: 'weekly' },
  { label: 'This Month', value: 'monthly' },
  { label: 'This Year', value: 'yearly' },
];

const BRAND_COLORS = ['#176B45', '#F29D38', '#24332C', '#E9F5EC', '#3D9970', '#F7F4E9'];

export default function AnalyticsDashboard() {
  const [data, setData] = useState(null);
  const [period, setPeriod] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await analyticsApi.overview({ period });
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => { loadAnalytics(); }, [loadAnalytics]);

  const handleDownload = async (reportType, format) => {
    setDownloading(`${reportType}-${format}`);
    try {
      await reportsApi.download(reportType, format);
    } catch (err) {
      alert(`Download failed: ${err.message}`);
    } finally {
      setDownloading('');
    }
  };

  const s = data?.summary || {};
  const trends = data?.trends || [];
  const catDist = data?.category_distribution || [];
  const ngoPerf = (data?.ngo_performance || []).slice(0, 10);
  const provPerf = (data?.provider_performance || []).slice(0, 10);
  const volPerf = (data?.volunteer_performance || []).slice(0, 10);

  return (
    <div className="space-y-6">
      {/* Period Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <Calendar className="text-green-700 w-5 h-5 flex-shrink-0" />
        <span className="text-sm font-medium text-gray-700">Period:</span>
        <div className="flex flex-wrap gap-2">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              onClick={() => setPeriod(p.value)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                period === p.value
                  ? 'bg-green-700 text-white'
                  : 'bg-green-50 text-green-800 hover:bg-green-100'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <button
          onClick={loadAnalytics}
          className="ml-auto flex items-center gap-1.5 text-sm text-green-700 hover:text-green-900 font-medium"
        >
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      <DashboardStatusBanner loading={loading} error={error} onRetry={loadAnalytics} />

      {!loading && !error && (
        <>
          {/* Summary Stats */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            <StatCard icon={Users} label="Total Users" value={s.total_users ?? '—'} color="green" />
            <StatCard icon={Package} label="Food Listings" value={s.total_food_listings ?? '—'} color="orange" />
            <StatCard icon={HeartHandshake} label="Completed Donations" value={s.completed_donations ?? '—'} color="green" />
            <StatCard icon={Truck} label="Deliveries Done" value={s.completed_deliveries ?? '—'} color="orange" />
            <StatCard icon={AlertTriangle} label="Expired Items" value={s.expired_food_count ?? '—'} color="red" />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-green-50 rounded-xl p-4 text-center">
              <p className="text-xs text-gray-500 mb-1">Verified NGOs</p>
              <p className="text-2xl font-bold text-green-700">{s.verified_ngos ?? '—'}</p>
            </div>
            <div className="bg-orange-50 rounded-xl p-4 text-center">
              <p className="text-xs text-gray-500 mb-1">Food Providers</p>
              <p className="text-2xl font-bold text-orange-600">{s.food_providers ?? '—'}</p>
            </div>
            <div className="bg-green-50 rounded-xl p-4 text-center">
              <p className="text-xs text-gray-500 mb-1">Pending Requests</p>
              <p className="text-2xl font-bold text-green-700">{s.pending_requests ?? '—'}</p>
            </div>
            <div className="bg-red-50 rounded-xl p-4 text-center">
              <p className="text-xs text-gray-500 mb-1">Expired Food (qty)</p>
              <p className="text-2xl font-bold text-red-600">{s.expired_food_quantity ?? '—'} kg</p>
            </div>
          </div>

          {/* Trends Chart */}
          {trends.length > 0 && (
            <Card>
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="text-green-700 w-5 h-5" />
                <h3 className="font-semibold text-gray-800">Donation & Distribution Trends</h3>
              </div>
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={trends} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <defs>
                    <linearGradient id="cDonated" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#176B45" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#176B45" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="cDistributed" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#F29D38" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#F29D38" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E9F5EC" />
                  <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v, n) => [`${v} kg`, n === 'donated_qty' ? 'Donated' : 'Distributed']} />
                  <Legend formatter={(v) => v === 'donated_qty' ? 'Donated (kg)' : 'Distributed (kg)'} />
                  <Area type="monotone" dataKey="donated_qty" stroke="#176B45" fill="url(#cDonated)" strokeWidth={2} />
                  <Area type="monotone" dataKey="distributed_qty" stroke="#F29D38" fill="url(#cDistributed)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </Card>
          )}

          {/* Category Distribution + NGO Perf */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {catDist.length > 0 && (
              <Card>
                <div className="flex items-center gap-2 mb-4">
                  <BarChart3 className="text-green-700 w-5 h-5" />
                  <h3 className="font-semibold text-gray-800">Food Category Distribution</h3>
                </div>
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie data={catDist} dataKey="quantity" nameKey="category" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}>
                      {catDist.map((_, i) => (
                        <Cell key={i} fill={BRAND_COLORS[i % BRAND_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => [`${v} kg`, 'Quantity']} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </Card>
            )}

            {ngoPerf.length > 0 && (
              <Card>
                <div className="flex items-center gap-2 mb-4">
                  <HeartHandshake className="text-green-700 w-5 h-5" />
                  <h3 className="font-semibold text-gray-800">NGO Performance (by quantity)</h3>
                </div>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={ngoPerf} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E9F5EC" />
                    <XAxis dataKey="org_name" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v) => [`${v} kg`, 'Total Quantity']} />
                    <Bar dataKey="total_quantity" fill="#176B45" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </Card>
            )}
          </div>

          {/* Volunteer & Provider Performance */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {volPerf.length > 0 && (
              <Card>
                <div className="flex items-center gap-2 mb-4">
                  <Truck className="text-orange-500 w-5 h-5" />
                  <h3 className="font-semibold text-gray-800">Volunteer Delivery Rates</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-green-100">
                        <th className="text-left py-2 text-gray-600 font-medium">Volunteer</th>
                        <th className="text-right py-2 text-gray-600 font-medium">Assigned</th>
                        <th className="text-right py-2 text-gray-600 font-medium">Completed</th>
                        <th className="text-right py-2 text-gray-600 font-medium">Rate %</th>
                      </tr>
                    </thead>
                    <tbody>
                      {volPerf.map((v) => (
                        <tr key={v.volunteer_id} className="border-b border-gray-50 hover:bg-green-50">
                          <td className="py-2 font-medium text-gray-800">{v.full_name}</td>
                          <td className="py-2 text-right text-gray-600">{v.assigned_tasks}</td>
                          <td className="py-2 text-right text-gray-600">{v.completed_tasks}</td>
                          <td className="py-2 text-right">
                            <span className={`font-semibold ${v.completion_rate_pct >= 80 ? 'text-green-700' : v.completion_rate_pct >= 50 ? 'text-orange-500' : 'text-red-500'}`}>
                              {v.completion_rate_pct}%
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {provPerf.length > 0 && (
              <Card>
                <div className="flex items-center gap-2 mb-4">
                  <Package className="text-green-700 w-5 h-5" />
                  <h3 className="font-semibold text-gray-800">Provider Performance</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-green-100">
                        <th className="text-left py-2 text-gray-600 font-medium">Provider</th>
                        <th className="text-right py-2 text-gray-600 font-medium">Listings</th>
                        <th className="text-right py-2 text-gray-600 font-medium">Total Qty</th>
                        <th className="text-right py-2 text-gray-600 font-medium">Donations</th>
                      </tr>
                    </thead>
                    <tbody>
                      {provPerf.map((p) => (
                        <tr key={p.provider_id} className="border-b border-gray-50 hover:bg-green-50">
                          <td className="py-2 font-medium text-gray-800">{p.business_name}</td>
                          <td className="py-2 text-right text-gray-600">{p.total_listings}</td>
                          <td className="py-2 text-right text-gray-600">{p.total_food_quantity} kg</td>
                          <td className="py-2 text-right font-semibold text-green-700">{p.completed_donations}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </div>

          {/* Report Downloads */}
          <Card>
            <div className="flex items-center gap-2 mb-4">
              <Download className="text-green-700 w-5 h-5" />
              <h3 className="font-semibold text-gray-800">Download Reports</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { type: 'donations', label: 'Donation Report' },
                { type: 'distribution', label: 'Distribution Report' },
                { type: 'ngo-activity', label: 'NGO Activity Report' },
                { type: 'provider-activity', label: 'Provider Report' },
                { type: 'volunteer-delivery', label: 'Volunteer Report' },
                { type: 'expiry', label: 'Expiry Report' },
                { type: 'impact', label: 'Impact Report' },
                { type: 'matching-comparison', label: 'Matching Comparison' },
              ].map(({ type, label }) => (
                <div key={type} className="flex gap-2">
                  <button
                    onClick={() => handleDownload(type, 'csv')}
                    disabled={!!downloading}
                    className="flex-1 py-2 px-3 rounded-lg bg-green-50 text-green-800 text-xs font-medium hover:bg-green-100 disabled:opacity-50 transition-colors truncate"
                  >
                    {downloading === `${type}-csv` ? 'Downloading…' : `${label} CSV`}
                  </button>
                  <button
                    onClick={() => handleDownload(type, 'pdf')}
                    disabled={!!downloading}
                    className="flex-1 py-2 px-3 rounded-lg bg-orange-50 text-orange-800 text-xs font-medium hover:bg-orange-100 disabled:opacity-50 transition-colors truncate"
                  >
                    {downloading === `${type}-pdf` ? 'Downloading…' : `${label} PDF`}
                  </button>
                </div>
              ))}
            </div>
          </Card>
        </>
      )}

      {!loading && !error && trends.length === 0 && catDist.length === 0 && (
        <div className="text-center py-12 text-gray-400">
          <BarChart3 className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p className="text-sm">No analytics data available for the selected period.</p>
        </div>
      )}
    </div>
  );
}
