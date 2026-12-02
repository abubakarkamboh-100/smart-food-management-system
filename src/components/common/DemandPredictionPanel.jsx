/**
 * DemandPredictionPanel — Part 4
 * Visualizes OLS/baseline demand forecast from /api/analytics/demand-prediction.
 */
import { useCallback, useEffect, useState } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer, ReferenceLine,
} from 'recharts';
import { TrendingUp, Info, AlertCircle, RefreshCw } from 'lucide-react';
import { analytics as analyticsApi } from '../../services/api';
import DashboardStatusBanner from '../dashboard/DashboardStatusBanner';
import Card from './Card';

export default function DemandPredictionPanel({ ngoUserId = null, compact = false }) {
  const [data, setData] = useState(null);
  const [horizon, setHorizon] = useState(7);
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { horizon_days: horizon };
      if (ngoUserId) params.ngo_user_id = ngoUserId;
      if (category) params.category = category;
      const res = await analyticsApi.demandPrediction(params);
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load demand prediction.');
    } finally {
      setLoading(false);
    }
  }, [horizon, category, ngoUserId]);

  useEffect(() => { load(); }, [load]);

  // Combine history + forecast for the chart
  const chartData = [
    ...(data?.history || []).map((h) => ({
      date: h.date,
      actual: h.actual_quantity,
      predicted: null,
    })),
    ...(data?.forecast || []).map((f) => ({
      date: f.date,
      actual: null,
      predicted: f.predicted_quantity,
    })),
  ];

  const methodLabel = data?.method_label || '';
  const isInsufficient = data?.data_sufficiency === 'insufficient' || data?.data_sufficiency === 'none';
  const metrics = data?.metrics || {};

  return (
    <div className="space-y-5">
      {!compact && (
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-600 font-medium">Forecast Days:</label>
            <select
              value={horizon}
              onChange={(e) => setHorizon(Number(e.target.value))}
              className="border border-gray-200 rounded-lg px-2 py-1.5 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-green-500"
            >
              {[3, 7, 14, 21, 30].map((d) => (
                <option key={d} value={d}>{d} days</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <label className="text-sm text-gray-600 font-medium">Category:</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="border border-gray-200 rounded-lg px-2 py-1.5 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-green-500"
            >
              <option value="">All Categories</option>
              {['Prepared Meals', 'Bakery', 'Fruits', 'Vegetables', 'Dairy', 'Packaged Food', 'Dry Grains & Staples', 'Beverages'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <button onClick={load} className="flex items-center gap-1 text-sm text-green-700 hover:text-green-900 font-medium ml-auto">
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>
      )}

      <DashboardStatusBanner loading={loading} error={error} onRetry={load} />

      {!loading && !error && data && (
        <>
          {/* Method Label */}
          <div className={`flex items-start gap-2 rounded-lg p-3 text-sm ${isInsufficient ? 'bg-orange-50 border border-orange-200' : 'bg-green-50 border border-green-200'}`}>
            <Info className={`w-4 h-4 mt-0.5 flex-shrink-0 ${isInsufficient ? 'text-orange-500' : 'text-green-700'}`} />
            <div>
              <p className={`font-medium ${isInsufficient ? 'text-orange-700' : 'text-green-800'}`}>{methodLabel}</p>
              {data.limitation_note && <p className="text-gray-500 text-xs mt-1">{data.limitation_note}</p>}
              <p className="text-gray-400 text-xs mt-1">
                {data.historical_observations} historical observations · {data.horizon_days}-day forecast
                {data.is_ml_model === false && ' · Statistical (not ML/AI)'}
              </p>
            </div>
          </div>

          {/* Accuracy Metrics (only shown when genuinely computed) */}
          {metrics.mae !== null && (
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-gray-50 rounded-xl p-3 text-center">
                <p className="text-xs text-gray-400 mb-1">MAE</p>
                <p className="text-lg font-bold text-gray-700">{metrics.mae} kg</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-3 text-center">
                <p className="text-xs text-gray-400 mb-1">RMSE</p>
                <p className="text-lg font-bold text-gray-700">{metrics.rmse} kg</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-3 text-center">
                <p className="text-xs text-gray-400 mb-1">Holdout Split</p>
                <p className="text-xs font-medium text-gray-600 mt-1">{metrics.evaluation_split}</p>
              </div>
            </div>
          )}

          {/* Chart */}
          {chartData.length > 0 ? (
            <Card>
              <h4 className="font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-green-700" />
                Historical vs Predicted Demand
              </h4>
              <ResponsiveContainer width="100%" height={compact ? 160 : 260}>
                <LineChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E9F5EC" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} label={{ value: 'kg', position: 'insideLeft', fontSize: 10 }} />
                  <Tooltip formatter={(v, n) => [`${v} kg`, n === 'actual' ? 'Actual Demand' : 'Forecast']} />
                  <Legend formatter={(v) => v === 'actual' ? 'Actual Demand (kg)' : 'Forecast (kg)'} />
                  {data.history?.length > 0 && (
                    <ReferenceLine
                      x={data.history[data.history.length - 1]?.date}
                      stroke="#F29D38"
                      strokeDasharray="4 4"
                      label={{ value: 'Forecast →', position: 'top', fontSize: 10, fill: '#F29D38' }}
                    />
                  )}
                  <Line type="monotone" dataKey="actual" stroke="#176B45" strokeWidth={2} dot={{ r: 3 }} connectNulls={false} />
                  <Line type="monotone" dataKey="predicted" stroke="#F29D38" strokeWidth={2} strokeDasharray="6 3" dot={{ r: 3 }} connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            </Card>
          ) : (
            <div className="text-center py-8 text-gray-400">
              <AlertCircle className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <p className="text-sm">No data to display for the selected filters.</p>
            </div>
          )}

          {/* Forecast Table */}
          {!compact && data.forecast?.length > 0 && (
            <Card>
              <h4 className="font-semibold text-gray-800 mb-3">Forecast Table</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-green-100">
                      <th className="text-left py-2 text-gray-600 font-medium">Date</th>
                      <th className="text-left py-2 text-gray-600 font-medium">Day</th>
                      <th className="text-right py-2 text-gray-600 font-medium">Predicted Demand (kg)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.forecast.map((f) => (
                      <tr key={f.date} className="border-b border-gray-50 hover:bg-green-50">
                        <td className="py-2 font-mono text-gray-700">{f.date}</td>
                        <td className="py-2 text-gray-500">{f.day_of_week}</td>
                        <td className="py-2 text-right font-semibold text-green-700">{f.predicted_quantity}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
