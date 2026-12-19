import { useCallback, useEffect, useMemo, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  History,
  LayoutDashboard,
  Lock,
  Map,
  MapPin,
  Phone,
  Route as RouteIcon,
  Truck,
} from 'lucide-react';
import DashboardLayout from '../../../components/dashboard/DashboardLayout';
import DashboardStatusBanner from '../../../components/dashboard/DashboardStatusBanner';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import EmptyState from '../../../components/dashboard/EmptyState';
import StatCard from '../../../components/common/StatCard';
import Card from '../../../components/common/Card';
import Button from '../../../components/common/Button';
import { pickup as pickupApi } from '../../../services/api';
import { useAuth } from '../../../contexts/AuthContext';
import FoodMap from '../../../components/common/FoodMap';

const navItems = [
  { label: 'Overview', to: '/dashboard/volunteer', icon: LayoutDashboard, end: true },
  { label: 'Task Management', to: '/dashboard/volunteer/tasks', icon: Truck },
  { label: 'Map & Routes', to: '/dashboard/volunteer/map', icon: Map },
  { label: 'Delivery History', to: '/dashboard/volunteer/history', icon: History },
];

const STATUS_TO_UI = {
  available: 'Available',
  assigned: 'Assigned',
  picked_up: 'Picked Up',
  in_transit: 'In Transit',
  delivered: 'Completed',
  cancelled: 'Cancelled',
};

const UI_TO_STATUS = {
  Available: 'available',
  Assigned: 'assigned',
  'Picked Up': 'picked_up',
  'In Transit': 'in_transit',
  Completed: 'delivered',
};

function mapTaskFromApi(t) {
  return {
    id: t.id,
    foodName: `Delivery Task #${t.id}`,
    areaSummary: `Schedule #${t.pickup_schedule_id}`,
    distanceKm: '—',
    pickupWindow: t.created_at ? t.created_at.slice(0, 10) : 'Scheduled',
    status: STATUS_TO_UI[t.status] || 'Available',
    privatePickupAddress: t.notes || 'Pickup address available after assignment',
    privatePickupContact: 'Provider contact via dispatch',
    privateDeliveryAddress: 'NGO drop-off address',
    privateDeliveryContact: 'NGO contact via dispatch',
  };
}

export default function VolunteerDashboard() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [apiError, setApiError] = useState('');
  const [routeData, setRouteData] = useState(null);
  const [loadingRoute, setLoadingRoute] = useState(false);

  const loadRouteOptimization = useCallback(async () => {
    setLoadingRoute(true);
    try {
      const res = await pickupApi.optimizeRoute();
      setRouteData(res);
    } catch {
      setRouteData(null);
    } finally {
      setLoadingRoute(false);
    }
  }, []);

  const loadTasks = useCallback(async () => {
    setLoadingData(true);
    setApiError('');
    try {
      const data = await pickupApi.tasks();
      setTasks(Array.isArray(data) ? data.map(mapTaskFromApi) : []);
    } catch (err) {
      setApiError(err.message || 'Failed to load delivery tasks.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const stats = useMemo(
    () => ({
      available: tasks.filter((t) => t.status === 'Available').length,
      assigned: tasks.filter((t) =>
        ['Assigned', 'Picked Up', 'In Transit'].includes(t.status)
      ).length,
      completed: tasks.filter((t) => t.status === 'Completed').length,
    }),
    [tasks]
  );

  const updateTaskStatus = async (id, nextStatus) => {
    setApiError('');
    try {
      if (nextStatus === 'Assigned') {
        await pickupApi.accept(id);
      } else {
        const backendStatus = UI_TO_STATUS[nextStatus];
        await pickupApi.updateStatus(id, backendStatus);
      }
      setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status: nextStatus } : t)));
    } catch (err) {
      setApiError(err.message || 'Failed to update task status.');
    }
  };

  return (
    <DashboardLayout
      roleTitle="Volunteer"
      roleSubtitle={user?.full_name || 'Verified Courier'}
      navItems={navItems}
      currentRolePath="/dashboard/volunteer"
    >
      <DashboardStatusBanner
        loading={loadingData}
        error={apiError}
        onRetry={loadTasks}
        loadingText="Loading pickup and delivery tasks…"
      />
      <Routes>
        {/* OVERVIEW */}
        <Route
          index
          element={
            <div className="space-y-6">
              <div className="grid gap-5 sm:grid-cols-3">
                <StatCard icon={ClipboardList} value={stats.available} label="Available Tasks" />
                <StatCard
                  icon={Truck}
                  value={stats.assigned}
                  label="Assigned Tasks"
                  accentColor="accent"
                />
                <StatCard
                  icon={CheckCircle2}
                  value={stats.completed}
                  label="Completed Deliveries"
                />
              </div>

              <Card>
                <div className="flex items-center justify-between">
                  <h2 className="font-heading text-lg font-bold text-dark-green">
                    Active & Available Tasks
                  </h2>
                  <Button variant="secondary" size="sm" to="/dashboard/volunteer/tasks">
                    Open Task Board
                  </Button>
                </div>
                <div className="mt-4 space-y-3">
                  {tasks
                    .filter((t) => t.status !== 'Completed')
                    .map((task) => (
                      <div
                        key={task.id}
                        className="flex flex-col gap-2 rounded-xl border border-dark-green/10 bg-cream/50 p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="text-sm font-semibold text-dark-green">{task.foodName}</p>
                          <p className="text-xs text-dark-green/70">
                            {task.areaSummary} • {task.distanceKm} km • {task.pickupWindow}
                          </p>
                        </div>
                        <StatusBadge status={task.status} />
                      </div>
                    ))}
                </div>
              </Card>
            </div>
          }
        />

        {/* TASK MANAGEMENT */}
        <Route
          path="tasks"
          element={
            <div className="space-y-6">
              <div>
                <h2 className="font-heading text-2xl font-bold text-dark-green">
                  Task Management
                </h2>
                <p className="text-sm text-dark-green/70">
                  Accept available pickup tasks and update pickup & delivery statuses. Private
                  addresses and contact details are only shown for authorized tasks.
                </p>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                {tasks
                  .filter((t) => t.status !== 'Completed')
                  .map((task) => {
                    const isAuthorized = task.status !== 'Available';
                    return (
                      <Card key={task.id} className="flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-primary">
                              {task.distanceKm} km route
                            </span>
                            <StatusBadge status={task.status} />
                          </div>

                          <h3 className="mt-2 font-heading text-lg font-bold text-dark-green">
                            {task.foodName}
                          </h3>
                          <p className="mt-1 flex items-center gap-1.5 text-xs text-dark-green/70">
                            <Clock className="h-3.5 w-3.5 text-accent-dark" />
                            Pickup Window: {task.pickupWindow}
                          </p>

                          {isAuthorized ? (
                            <div className="mt-4 space-y-3 rounded-xl bg-light-green/50 p-4 text-xs">
                              <div>
                                <p className="font-semibold text-primary flex items-center gap-1.5">
                                  <MapPin className="h-3.5 w-3.5" />
                                  Pickup Details (Authorized)
                                </p>
                                <p className="mt-1 text-dark-green">{task.privatePickupAddress}</p>
                                <p className="mt-0.5 flex items-center gap-1 text-dark-green/80">
                                  <Phone className="h-3 w-3" />
                                  {task.privatePickupContact}
                                </p>
                              </div>
                              <div className="border-t border-primary/15 pt-2.5">
                                <p className="font-semibold text-primary flex items-center gap-1.5">
                                  <MapPin className="h-3.5 w-3.5" />
                                  Delivery Details (Authorized)
                                </p>
                                <p className="mt-1 text-dark-green">
                                  {task.privateDeliveryAddress}
                                </p>
                                <p className="mt-0.5 flex items-center gap-1 text-dark-green/80">
                                  <Phone className="h-3 w-3" />
                                  {task.privateDeliveryContact}
                                </p>
                              </div>
                            </div>
                          ) : (
                            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-dark-green/10 bg-cream/70 p-4 text-xs text-dark-green/75">
                              <Lock className="h-4 w-4 shrink-0 text-primary mt-0.5" />
                              <div>
                                <p className="font-semibold text-dark-green">
                                  General Route: {task.areaSummary}
                                </p>
                                <p className="mt-0.5">
                                  Private street addresses and contact numbers are hidden until you
                                  accept this task.
                                </p>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="mt-5 flex flex-wrap gap-2 border-t border-dark-green/10 pt-4">
                          {task.status === 'Available' && (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => updateTaskStatus(task.id, 'Assigned')}
                            >
                              Accept Task
                            </Button>
                          )}
                          {task.status === 'Assigned' && (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => updateTaskStatus(task.id, 'Picked Up')}
                            >
                              Mark as Picked Up
                            </Button>
                          )}
                          {task.status === 'Picked Up' && (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => updateTaskStatus(task.id, 'In Transit')}
                            >
                              Mark In Transit
                            </Button>
                          )}
                          {task.status === 'In Transit' && (
                            <Button
                              variant="accent"
                              size="sm"
                              onClick={() => updateTaskStatus(task.id, 'Completed')}
                            >
                              Confirm Task Completion
                            </Button>
                          )}
                        </div>
                      </Card>
                    );
                  })}
              </div>
            </div>
          }
        />

        {/* HISTORY */}
        <Route
          path="history"
          element={
            <div className="space-y-6">
              <div>
                <h2 className="font-heading text-2xl font-bold text-dark-green">
                  Delivery & Pickup History
                </h2>
                <p className="text-sm text-dark-green/70">
                  Completed pickups, deliveries, and verified task records.
                </p>
              </div>

              <Card padding="p-0" className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-light-green/60 text-xs uppercase text-dark-green/75">
                      <tr>
                        <th className="px-5 py-3.5 font-semibold">Food Batch</th>
                        <th className="px-5 py-3.5 font-semibold">Route</th>
                        <th className="px-5 py-3.5 font-semibold">Distance</th>
                        <th className="px-5 py-3.5 font-semibold">Window</th>
                        <th className="px-5 py-3.5 font-semibold">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-dark-green/10">
                      {tasks
                        .filter((t) => t.status === 'Completed')
                        .map((task) => (
                          <tr key={task.id} className="hover:bg-cream/50">
                            <td className="px-5 py-4 font-medium text-dark-green">
                              {task.foodName}
                            </td>
                            <td className="px-5 py-4 text-dark-green/75">{task.areaSummary}</td>
                            <td className="px-5 py-4">{task.distanceKm} km</td>
                            <td className="px-5 py-4 text-dark-green/75">{task.pickupWindow}</td>
                            <td className="px-5 py-4">
                              <StatusBadge status={task.status} />
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          }
        />

        {/* MAP & ROUTE OPTIMIZATION */}
        <Route
          path="map"
          element={
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-heading text-2xl font-bold text-dark-green">
                    Map &amp; Route Optimization
                  </h2>
                  <p className="text-sm text-dark-green/70">
                    Nearest-neighbor route ordering vs. FIFO baseline using Haversine coordinates.
                  </p>
                </div>
                <Button variant="secondary" size="sm" onClick={loadRouteOptimization} disabled={loadingRoute}>
                  <RouteIcon className="mr-1.5 h-4 w-4" />
                  {loadingRoute ? 'Calculating...' : 'Optimize My Route'}
                </Button>
              </div>

              {routeData && (
                <Card>
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-soft-gray/60 pb-3">
                    <div>
                      <h3 className="font-heading text-base font-bold text-dark-green">
                        Suggested Pickup Sequence ({routeData.total_active_tasks || 0} stops)
                      </h3>
                      <p className="text-xs text-dark-green/65">
                        Algorithm: {routeData.routing_method || routeData.algorithm || 'Greedy Nearest-Neighbor'}
                      </p>
                    </div>
                    <div className="flex gap-4 text-xs">
                      <span className="rounded-lg bg-light-green px-3 py-1.5 font-semibold text-primary-green">
                        Optimized: {routeData.optimized_distance_km ?? 0} km
                      </span>
                      <span className="rounded-lg bg-warm-cream px-3 py-1.5 font-semibold text-dark-green/80">
                        FIFO Baseline: {routeData.baseline_distance_km ?? 0} km
                      </span>
                    </div>
                  </div>
                  {Array.isArray(routeData.optimized_stops) && routeData.optimized_stops.length > 0 ? (
                    <ol className="mt-4 space-y-2">
                      {routeData.optimized_stops.map((stop, idx) => (
                        <li key={stop.task_id || idx} className="flex items-center justify-between rounded-xl border border-soft-gray/60 px-4 py-2.5 text-sm">
                          <span className="font-medium text-dark-green">
                            {idx + 1}. Task #{stop.task_id} — {stop.pickup_name || stop.pickup_address || 'Pickup Stop'}
                          </span>
                          <span className="text-xs text-dark-green/65">
                            {stop.direct_leg_km != null ? `${stop.direct_leg_km} km` : 'No coords'}
                          </span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="mt-3 text-sm text-dark-green/70">
                      No active assigned stops with coordinates to optimize.
                    </p>
                  )}
                </Card>
              )}

              <FoodMap />
            </div>
          }
        />
      </Routes>
    </DashboardLayout>
  );
}
