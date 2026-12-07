/**
 * ImpactDashboard — Part 4
 * Food impact metrics from real database via /api/analytics/impact.
 */
import { useCallback, useEffect, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, PieChart, Pie, Cell,
} from 'recharts';
import { HeartHandshake, Truck, Package, Users, Download, Info, RefreshCw } from 'lucide-react';
import { analytics as analyticsApi, reports as reportsApi } from '../../services/api';
import DashboardStatusBanner from '../dashboard/DashboardStatusBanner';
import Card from './Card';

const COLORS = ['#176B45', '#F29D38', '#24332C', '#3D9970', '#E9892A', '#6BAF8A'];
const DONATED_COLORS = ['#176B45', '#2E8B57', '#3D9970', '#0F5132'];
const DISTRIBUTED_COLORS = ['#F29D38', '#E9892A', '#D97706', '#B45309'];
const PERIODS = [
  { label: 'All Time', value: 'all' },
  { label: 'Weekly', value: 'weekly' },
  { label: 'Monthly', value: 'monthly' },
  { label: 'Yearly', value: 'yearly' },
];

function CategoryTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  const unitParts = Array.isArray(item.by_unit)
    ? item.by_unit.map((u) => `${u.quantity} ${u.unit}`).join(', ')
    : '';
  return (
    <div className="bg-white border border-gray-200 rounded-lg px-3 py-2 shadow-sm text-xs">
      <p className="font-semibold text-gray-800">{item.category}</p>
      <p className="text-green-700">
        {item.donations} donation{item.donations === 1 ? '' : 's'}
      </p>
      {unitParts && <p className="text-gray-600 mt-0.5">{unitParts}</p>}
    </div>
  );
}

export default function ImpactDashboard({ compact = false }) {
  const [data, setData] = useState(null);
  const [period, setPeriod] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await analyticsApi.impact({ period });
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load impact data.');
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => { load(); }, [load]);

  const handleDownload = async (format) => {
    setDownloading(true);
    try {
      await reportsApi.download('impact', format);
    } catch (err) {
      alert(`Download failed: ${err.message}`);
    } finally {
      setDownloading(false);
    }
  };

  const monthly = data?.monthly_impact || [];
  const catDist = data?.category_distribution || [];
  const units = data?.units?.length
    ? data.units
    : Array.from(
        new Set(
          monthly.flatMap((m) => [
            ...Object.keys(m.donated_by_unit || {}),
            ...Object.keys(m.distributed_by_unit || {}),
          ]),
        ),
      ).sort();

  const monthlyChartData = monthly.map((m) => {
    const row = { month: m.month };
    units.forEach((u) => {
      row[`donated_${u}`] = m.donated_by_unit?.[u] ?? 0;
      row[`distributed_${u}`] = m.distributed_by_unit?.[u] ?? 0;
    });
    return row;
  });

  return (
    <div className="space-y-6">
      {/* Period Filter */}
      {!compact && (
        <div className="flex flex-wrap items-center gap-3">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              onClick={() => setPeriod(p.value)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                period === p.value ? 'bg-green-700 text-white' : 'bg-green-50 text-green-800 hover:bg-green-100'
              }`}
            >
              {p.label}
            </button>
          ))}
          <button onClick={load} className="ml-auto text-sm text-green-700 hover:text-green-900 font-medium flex items-center gap-1">
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>
      )}

      <DashboardStatusBanner loading={loading} error={error} onRetry={load} />

      {!loading && !error && data && (
        <>
          {/* KPI Summary */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="bg-green-50 rounded-xl p-4 border border-green-100">
              <div className="flex items-center gap-2 mb-2">
                <Package className="w-5 h-5 text-green-700" />
                <span className="text-xs text-gray-500 font-medium uppercase tracking-wide">Food Donated</span>
              </div>
              {Array.isArray(data.donated_by_unit) && data.donated_by_unit.length > 0 ? (
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  {data.donated_by_unit.map((u) => (
                    <span key={u.unit} className="text-xl font-bold text-green-700">
                      {u.quantity} <span className="text-sm font-normal text-gray-500">{u.unit}</span>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-2xl font-bold text-green-700">{data.total_food_donated_quantity} <span className="text-sm font-normal text-gray-500">units</span></p>
              )}
            </div>
            <div className="bg-orange-50 rounded-xl p-4 border border-orange-100">
              <div className="flex items-center gap-2 mb-2">
                <Truck className="w-5 h-5 text-orange-600" />
                <span className="text-xs text-gray-500 font-medium uppercase tracking-wide">Food Distributed</span>
              </div>
              {Array.isArray(data.distributed_by_unit) && data.distributed_by_unit.length > 0 ? (
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  {data.distributed_by_unit.map((u) => (
                    <span key={u.unit} className="text-xl font-bold text-orange-600">
                      {u.quantity} <span className="text-sm font-normal text-gray-500">{u.unit}</span>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-2xl font-bold text-orange-600">{data.total_food_distributed_quantity} <span className="text-sm font-normal text-gray-500">units</span></p>
              )}
            </div>
            <div className="bg-green-50 rounded-xl p-4 border border-green-100">
              <div className="flex items-center gap-2 mb-2">
                <HeartHandshake className="w-5 h-5 text-green-700" />
                <span className="text-xs text-gray-500 font-medium uppercase tracking-wide">Completed Donations</span>
              </div>
              <p className="text-2xl font-bold text-green-700">{data.completed_donations}</p>
            </div>
            <div className="bg-green-50 rounded-xl p-4 border border-green-100">
              <div className="flex items-center gap-2 mb-2">
                <Users className="w-5 h-5 text-green-700" />
                <span className="text-xs text-gray-500 font-medium uppercase tracking-wide">NGOs Supported</span>
              </div>
              <p className="text-2xl font-bold text-green-700">{data.ngos_supported}</p>
            </div>
            <div className="bg-orange-50 rounded-xl p-4 border border-orange-100">
              <div className="flex items-center gap-2 mb-2">
                <Truck className="w-5 h-5 text-orange-600" />
                <span className="text-xs text-gray-500 font-medium uppercase tracking-wide">Completed Deliveries</span>
              </div>
              <p className="text-2xl font-bold text-orange-600">{data.completed_deliveries}</p>
            </div>
            <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
              <div className="flex items-center gap-2 mb-2">
                <Info className="w-4 h-4 text-gray-400" />
                <span className="text-xs text-gray-500 font-medium uppercase tracking-wide">People Served</span>
              </div>
              <p className="text-sm text-gray-400 italic">
                {data.people_served !== null ? data.people_served : 'Not Recorded'}
              </p>
              {data.people_served_note && (
                <p className="text-xs text-gray-400 mt-1">{data.people_served_note}</p>
              )}
            </div>
          </div>

          {/* Monthly Impact Chart */}
          {!compact && monthlyChartData.length > 0 && units.length > 0 && (
            <Card>
              <h3 className="font-semibold text-gray-800 mb-4">Monthly Donation Impact</h3>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={monthlyChartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E9F5EC" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(value, name) => {
                      const match = typeof name === 'string' ? name.match(/\(([^)]+)\)$/) : null;
                      const unit = match ? match[1] : '';
                      return [unit ? `${value} ${unit}` : value, name];
                    }}
                  />
                  <Legend />
                  {units.flatMap((u, idx) => [
                    <Bar
                      key={`donated_${u}`}
                      dataKey={`donated_${u}`}
                      name={`Donated (${u})`}
                      fill={DONATED_COLORS[idx % DONATED_COLORS.length]}
                      radius={[4, 4, 0, 0]}
                    />,
                    <Bar
                      key={`distributed_${u}`}
                      dataKey={`distributed_${u}`}
                      name={`Distributed (${u})`}
                      fill={DISTRIBUTED_COLORS[idx % DISTRIBUTED_COLORS.length]}
                      radius={[4, 4, 0, 0]}
                    />,
                  ])}
                </BarChart>
              </ResponsiveContainer>
            </Card>
          )}

          {/* Category Distribution */}
          {!compact && catDist.length > 0 && (
            <Card>
              <h3 className="font-semibold text-gray-800 mb-4">Impact by Food Category (Donations)</h3>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={catDist}
                    dataKey="donations"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                  >
                    {catDist.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip content={<CategoryTooltip />} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
              <div className="mt-4 space-y-1.5 border-t border-gray-100 pt-3">
                {catDist.map((cat) => (
                  <div key={cat.category} className="flex flex-wrap items-center justify-between text-xs text-gray-600 gap-2">
                    <span className="font-medium text-gray-800">
                      {cat.category} ({cat.donations} donation{cat.donations === 1 ? '' : 's'})
                    </span>
                    <span className="text-gray-600">
                      {Array.isArray(cat.by_unit) && cat.by_unit.length > 0
                        ? cat.by_unit.map((u) => `${u.quantity} ${u.unit}`).join(' · ')
                        : '—'}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Download */}
          {!compact && (
            <div className="flex gap-3">
              <button
                onClick={() => handleDownload('csv')}
                disabled={downloading}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-green-700 text-white text-sm font-medium hover:bg-green-800 disabled:opacity-50 transition-colors"
              >
                <Download className="w-4 h-4" />
                {downloading ? 'Downloading…' : 'Download CSV Report'}
              </button>
              <button
                onClick={() => handleDownload('pdf')}
                disabled={downloading}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-orange-500 text-white text-sm font-medium hover:bg-orange-600 disabled:opacity-50 transition-colors"
              >
                <Download className="w-4 h-4" />
                {downloading ? 'Downloading…' : 'Download PDF Report'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
