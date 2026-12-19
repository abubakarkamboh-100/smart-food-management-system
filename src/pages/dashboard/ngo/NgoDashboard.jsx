import { useCallback, useEffect, useMemo, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  HeartHandshake,
  LayoutDashboard,
  Map,
  MapPin,
  PackageCheck,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import DashboardLayout from '../../../components/dashboard/DashboardLayout';
import DashboardStatusBanner from '../../../components/dashboard/DashboardStatusBanner';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import SearchFilterBar from '../../../components/dashboard/SearchFilterBar';
import Modal from '../../../components/dashboard/Modal';
import ConfirmModal from '../../../components/dashboard/ConfirmModal';
import EmptyState from '../../../components/dashboard/EmptyState';
import StatCard from '../../../components/common/StatCard';
import Card from '../../../components/common/Card';
import Button from '../../../components/common/Button';
import FormInput from '../../../components/common/FormInput';
import {
  donations as donationsApi,
  pickup as pickupApi,
  surplus as surplusApi,
  users as usersApi,
} from '../../../services/api';
import { useAuth } from '../../../contexts/AuthContext';
import { initialNgoProfile } from '../../../data/dashboardData';
import DemandPredictionPanel from '../../../components/common/DemandPredictionPanel';
import ImpactDashboard from '../../../components/common/ImpactDashboard';
import FoodMap from '../../../components/common/FoodMap';

const navItems = [
  { label: 'Overview', to: '/dashboard/ngo', icon: LayoutDashboard, end: true },
  { label: 'Find Food', to: '/dashboard/ngo/find-food', icon: Search },
  { label: 'Smart Recommendations', to: '/dashboard/ngo/recommendations', icon: Sparkles },
  { label: 'Demand Forecast', to: '/dashboard/ngo/demand', icon: TrendingUp },
  { label: 'Request Management', to: '/dashboard/ngo/requests', icon: ClipboardList },
  { label: 'Received Food', to: '/dashboard/ngo/received', icon: PackageCheck },
  { label: 'Impact', to: '/dashboard/ngo/impact', icon: HeartHandshake },
  { label: 'Food Map', to: '/dashboard/ngo/map', icon: Map },
  { label: 'NGO Profile', to: '/dashboard/ngo/profile', icon: Building2 },
];

function mapSurplusToFood(s) {
  const fi = s.food_item || {};
  const expDate = fi.expiry_datetime ? fi.expiry_datetime.slice(0, 10) : 'Soon';
  const hoursLeft = fi.expiry_datetime
    ? (new Date(fi.expiry_datetime) - new Date()) / 3600000
    : 48;
  const urgency = hoursLeft <= 24 ? 'High' : hoursLeft <= 48 ? 'Medium' : 'Normal';
  return {
    id: s.id,
    name: fi.name || `Surplus Batch #${s.id}`,
    category: fi.category || 'Prepared Meals',
    quantityNum: Number(s.surplus_quantity),
    quantity: `${s.surplus_quantity} ${s.unit}`,
    unit: s.unit,
    provider: `Provider #${fi.provider_id || 'N/A'}`,
    location: fi.pickup_location || 'Pickup location on approval',
    expiry: expDate,
    urgency,
    distanceKm: s.distance ?? 'Unknown',
    suitabilityScore: s.score,
  };
}

function mapNgoRequest(req) {
  const statusMap = {
    pending: 'Pending',
    approved: 'Approved',
    rejected: 'Rejected',
    cancelled: 'Cancelled',
    completed: 'Completed',
  };
  const statusLabel = statusMap[req.status] || 'Pending';
  return {
    id: req.id, taskId:req.task_id, confirmed:req.confirmed, unit:req.unit,
    foodName: `Surplus #${req.surplus_food_id}`,
    provider: 'Food Provider',
    quantity: `${req.requested_quantity} ${req.unit}`,
    requestedAt: req.created_at ? req.created_at.slice(0, 10) : 'Recent',
    status: statusLabel,
    collectionStatus:
      statusLabel === 'Approved'
        ? 'Scheduled for Pickup'
        : statusLabel === 'Pending'
          ? 'Awaiting Provider Approval'
          : statusLabel,
  };
}

export default function NgoDashboard() {
  const { user } = useAuth();
  const [availableFood, setAvailableFood] = useState([]);
  const [requests, setRequests] = useState([]);
  const [received, setReceived] = useState([]);
  const [profile, setProfile] = useState({
    ...initialNgoProfile,
    orgName: user?.full_name || initialNgoProfile.orgName,
    contactPerson: user?.full_name || initialNgoProfile.contactPerson,
    email: user?.email || initialNgoProfile.email,
    phone: user?.phone || initialNgoProfile.phone,
    city: '',
    dailyCapacityMeals: '',
    latitude: '',
    longitude: '',
  });
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [apiError, setApiError] = useState('');

  const loadData = useCallback(async () => {
    setLoadingData(true);
    setApiError('');
    try {
      const [surplusList, myReqs, ngoProfile] = await Promise.all([
        surplusApi.list({ is_active: true }),
        donationsApi.my(),
        usersApi.getNgoProfile().catch(() => null),
      ]);
      setAvailableFood(Array.isArray(surplusList) ? surplusList.map(mapSurplusToFood) : []);
      const mappedReqs = Array.isArray(myReqs) ? myReqs.map(mapNgoRequest) : [];
      setRequests(mappedReqs);
      setReceived(
        mappedReqs
          .filter((r) => r.status === 'Completed')
          .map((r) => ({
            id: r.id,
            foodName: r.foodName,
            provider: r.provider,
            quantity: r.quantity,
            receivedDate: r.requestedAt,
            confirmed:r.confirmed, taskId:r.taskId, unit:r.unit,
          }))
      );
      if (ngoProfile) {
        setProfile((prev) => ({
          ...prev,
          orgName: ngoProfile.org_name || prev.orgName,
          registrationNo: ngoProfile.registration_no || prev.registrationNo,
          address: ngoProfile.address || prev.address,
          city: ngoProfile.city || prev.city || '',
          dailyCapacityMeals:
            ngoProfile.daily_capacity_meals != null ? String(ngoProfile.daily_capacity_meals) : '',
          latitude: ngoProfile.latitude != null ? String(ngoProfile.latitude) : '',
          longitude: ngoProfile.longitude != null ? String(ngoProfile.longitude) : '',
          verificationStatus:
            ngoProfile.verification_status === 'verified'
              ? 'Verified'
              : ngoProfile.verification_status === 'rejected'
                ? 'Rejected'
                : 'Pending Verification',
        }));
      }
    } catch (err) {
      setApiError(err.message || 'Failed to load NGO dashboard data.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Filters for Find Food
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All Categories');
  const [locationFilter, setLocationFilter] = useState('All Locations');
  const [quantityFilter, setQuantityFilter] = useState('Any Quantity');
  const [deadlineFilter, setDeadlineFilter] = useState('All Deadlines');

  // Request modal
  const [requestTarget, setRequestTarget] = useState(null);
  const [requestQty, setRequestQty] = useState('');
  const [requestError, setRequestError] = useState('');

  // Cancel confirmation
  const [cancelTarget, setCancelTarget] = useState(null);
  const [profileSaved, setProfileSaved] = useState(false);

  const stats = useMemo(
    () => ({
      available: availableFood.length,
      requested: requests.filter((r) => r.status !== 'Cancelled').length,
      approved: requests.filter((r) => r.status === 'Approved').length,
      received: received.length,
    }),
    [availableFood, requests, received]
  );

  const filteredFood = useMemo(() => {
    const q = search.trim().toLowerCase();
    return availableFood.filter((item) => {
      const matchSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.provider.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q);
      const matchCat =
        categoryFilter === 'All Categories' || item.category === categoryFilter;
      const matchLoc =
        locationFilter === 'All Locations' || item.location.includes(locationFilter);
      const matchQty =
        quantityFilter === 'Any Quantity' ||
        (quantityFilter === '50+ units' && item.quantityNum >= 50) ||
        (quantityFilter === '100+ units' && item.quantityNum >= 100);
      const matchDeadline =
        deadlineFilter === 'All Deadlines' ||
        (deadlineFilter === 'Urgent (High)' && item.urgency === 'High');
      return matchSearch && matchCat && matchLoc && matchQty && matchDeadline;
    });
  }, [availableFood, search, categoryFilter, locationFilter, quantityFilter, deadlineFilter]);

  const handleSubmitRequest = async (e) => {
    e.preventDefault();
    const qtyNum = parseFloat(requestQty);
    if (!qtyNum || qtyNum <= 0) {
      setRequestError('Please specify a valid positive quantity.');
      return;
    }
    try {
      const created = await donationsApi.create({
        surplus_food_id: requestTarget.id,
        requested_quantity: qtyNum,
        unit: requestTarget.unit || 'kg',
      });
      setRequests((prev) => [mapNgoRequest(created), ...prev]);
      setRequestTarget(null);
      setRequestQty('');
      setRequestError('');
    } catch (err) {
      setRequestError(err.message || 'Failed to submit donation request.');
    }
  };

  const handleConfirmDelivery = async (id) => {
    try {
      const target = received.find((r) => r.id === id);
      const qty = parseFloat(target?.quantity) || 1;
      await pickupApi.confirm(target.taskId, { received_quantity: qty, unit: target.unit });
      setReceived((prev) => prev.map((r) => (r.id === id ? { ...r, confirmed: true } : r)));
    } catch (err) {
      setApiError(err.message);
    }
  };

  return (
    <DashboardLayout
      roleTitle="NGO / Charity"
      roleSubtitle={profile.orgName}
      navItems={navItems}
      currentRolePath="/dashboard/ngo"
    >
      <DashboardStatusBanner
        loading={loadingData}
        error={apiError}
        onRetry={loadData}
        loadingText="Loading available surplus food and requests…"
      />
      <Routes>
        {/* OVERVIEW */}
        <Route
          index
          element={
            <div className="space-y-6">
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard icon={Search} value={stats.available} label="Available Food" />
                <StatCard
                  icon={ClipboardList}
                  value={stats.requested}
                  label="Requested Food"
                  accentColor="accent"
                />
                <StatCard icon={CheckCircle2} value={stats.approved} label="Approved Requests" />
                <StatCard
                  icon={HeartHandshake}
                  value={stats.received}
                  label="Received Donations"
                  accentColor="accent"
                />
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                  <div className="flex items-center justify-between">
                    <h2 className="font-heading text-lg font-bold text-dark-green">
                      Top Smart Matches
                    </h2>
                    <Button variant="secondary" size="sm" to="/dashboard/ngo/recommendations">
                      View Recommendations
                    </Button>
                  </div>
                  <div className="mt-4 space-y-3">
                    {availableFood.slice(0, 3).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-xl border border-dark-green/10 bg-cream/50 p-3.5"
                      >
                        <div>
                          <p className="text-sm font-semibold text-dark-green">{item.name}</p>
                          <p className="text-xs text-dark-green/65">
                            {item.quantity} • {item.distanceKm} km away
                          </p>
                        </div>
                        <span className="rounded-full bg-light-green px-2.5 py-1 text-xs font-semibold text-primary">
                          {item.suitabilityScore==null?'Unrated':item.suitabilityScore+'% Match'}
                        </span>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card>
                  <div className="flex items-center justify-between">
                    <h2 className="font-heading text-lg font-bold text-dark-green">
                      Active Requests
                    </h2>
                    <Button variant="secondary" size="sm" to="/dashboard/ngo/requests">
                      Manage Requests
                    </Button>
                  </div>
                  <div className="mt-4 space-y-3">
                    {requests.map((req) => (
                      <div
                        key={req.id}
                        className="flex items-center justify-between rounded-xl border border-dark-green/10 bg-cream/50 p-3.5"
                      >
                        <div>
                          <p className="text-sm font-semibold text-dark-green">{req.foodName}</p>
                          <p className="text-xs text-dark-green/65">{req.collectionStatus}</p>
                        </div>
                        <StatusBadge status={req.status} />
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </div>
          }
        />

        {/* FIND FOOD */}
        <Route
          path="find-food"
          element={
            <div className="space-y-6">
              <div>
                <h2 className="font-heading text-2xl font-bold text-dark-green">Find Food</h2>
                <p className="text-sm text-dark-green/70">
                  Browse available surplus food and filter by category, location, quantity, or
                  expiry urgency.
                </p>
              </div>

              <SearchFilterBar
                searchValue={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search food name, provider, or city..."
                filters={[
                  {
                    label: 'Category',
                    value: categoryFilter,
                    onChange: setCategoryFilter,
                    options: [
                      'All Categories',
                      'Bakery & Bread',
                      'Cooked Meals',
                      'Fresh Produce',
                      'Dry Grains & Staples',
                    ],
                  },
                  {
                    label: 'Location',
                    value: locationFilter,
                    onChange: setLocationFilter,
                    options: ['All Locations', 'Lahore', 'Karachi', 'Islamabad'],
                  },
                  {
                    label: 'Quantity',
                    value: quantityFilter,
                    onChange: setQuantityFilter,
                    options: ['Any Quantity', '50+ units', '100+ units'],
                  },
                  {
                    label: 'Expiry',
                    value: deadlineFilter,
                    onChange: setDeadlineFilter,
                    options: ['All Deadlines', 'Urgent (High)'],
                  },
                ]}
                onReset={() => {
                  setSearch('');
                  setCategoryFilter('All Categories');
                  setLocationFilter('All Locations');
                  setQuantityFilter('Any Quantity');
                  setDeadlineFilter('All Deadlines');
                }}
              />

              {filteredFood.length > 0 ? (
                <div className="grid gap-5 md:grid-cols-2">
                  {filteredFood.map((item) => (
                    <Card key={item.id} hover className="flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-primary">
                            {item.category}
                          </span>
                          <StatusBadge
                            status={item.urgency === 'High' ? 'Expiring Soon' : 'Available'}
                          />
                        </div>
                        <h3 className="mt-2 font-heading text-lg font-bold text-dark-green">
                          {item.name}
                        </h3>
                        <p className="text-xs text-dark-green/65">{item.provider}</p>
                        <div className="mt-4 space-y-1.5 text-sm text-dark-green/80">
                          <p>
                            <strong>Quantity:</strong> {item.quantity}
                          </p>
                          <p className="flex items-center gap-1.5">
                            <MapPin className="h-4 w-4 text-primary" />
                            {item.location} ({item.distanceKm} km)
                          </p>
                          <p className="flex items-center gap-1.5">
                            <Clock className="h-4 w-4 text-accent-dark" />
                            Use by: {item.expiryDeadline}
                          </p>
                        </div>
                      </div>
                      <div className="mt-5 pt-4 border-t border-dark-green/10">
                        <Button
                          variant="primary"
                          size="sm"
                          className="w-full"
                          onClick={() => {
                            setRequestTarget(item);
                            setRequestQty(String(item.quantityNum));
                            setRequestError('');
                          }}
                        >
                          Request Food
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                <EmptyState title="No food listings match your filters" />
              )}
            </div>
          }
        />

        {/* SMART RECOMMENDATIONS */}
        <Route
          path="recommendations"
          element={
            <div className="space-y-6">
              <div>
                <h2 className="font-heading text-2xl font-bold text-dark-green">
                  Smart Recommendations
                </h2>
                <p className="text-sm text-dark-green/70">
                  Prioritized surplus matches based on suitable quantity, deadline urgency, and
                  pickup distance.
                </p>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                {availableFood
                  .slice()
                  .sort((a, b) => b.suitabilityScore - a.suitabilityScore)
                  .map((item) => (
                    <Card key={item.id} hover>
                      <div className="flex items-center justify-between">
                        <span className="rounded-full bg-light-green px-3 py-1 text-xs font-bold text-primary">
                          {item.suitabilityScore==null?'Unrated':item.suitabilityScore+'% Suitability Match'}
                        </span>
                        <span className="text-xs font-semibold text-accent-dark">
                          Urgency: {item.urgency}
                        </span>
                      </div>
                      <h3 className="mt-3 font-heading text-lg font-bold text-dark-green">
                        {item.name}
                      </h3>
                      <p className="text-xs text-dark-green/65">{item.provider}</p>
                      <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-cream/70 p-3 text-xs">
                        <div>
                          <span className="text-dark-green/60 block">Suitable Quantity</span>
                          <strong className="text-dark-green">{item.quantity}</strong>
                        </div>
                        <div>
                          <span className="text-dark-green/60 block">Distance</span>
                          <strong className="text-dark-green">{item.distanceKm} km away</strong>
                        </div>
                      </div>
                      <div className="mt-4">
                        <Button
                          variant="primary"
                          size="sm"
                          className="w-full"
                          onClick={() => {
                            setRequestTarget(item);
                            setRequestQty(String(item.quantityNum));
                          }}
                        >
                          Request Recommended Batch
                        </Button>
                      </div>
                    </Card>
                  ))}
              </div>
            </div>
          }
        />

        {/* REQUEST MANAGEMENT */}
        <Route
          path="requests"
          element={
            <div className="space-y-6">
              <div>
                <h2 className="font-heading text-2xl font-bold text-dark-green">
                  Request Management
                </h2>
                <p className="text-sm text-dark-green/70">
                  Track pending and approved requests, collection status, or cancel eligible
                  requests.
                </p>
              </div>

              <Card padding="p-0" className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-light-green/60 text-xs uppercase text-dark-green/75">
                      <tr>
                        <th className="px-5 py-3.5 font-semibold">Food Item</th>
                        <th className="px-5 py-3.5 font-semibold">Provider</th>
                        <th className="px-5 py-3.5 font-semibold">Quantity</th>
                        <th className="px-5 py-3.5 font-semibold">Collection Status</th>
                        <th className="px-5 py-3.5 font-semibold">Status</th>
                        <th className="px-5 py-3.5 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-dark-green/10">
                      {requests.map((req) => (
                        <tr key={req.id} className="hover:bg-cream/50">
                          <td className="px-5 py-4 font-medium text-dark-green">{req.foodName}</td>
                          <td className="px-5 py-4 text-dark-green/75">{req.provider}</td>
                          <td className="px-5 py-4">{req.quantity}</td>
                          <td className="px-5 py-4 text-xs text-dark-green/75">
                            {req.collectionStatus}
                          </td>
                          <td className="px-5 py-4">
                            <StatusBadge status={req.status} />
                          </td>
                          <td className="px-5 py-4 text-right">
                            {req.status === 'Pending' ? (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setCancelTarget(req)}
                              >
                                Cancel
                              </Button>
                            ) : (
                              <span className="text-xs text-dark-green/50">—</span>
                            )}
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

        {/* RECEIVED FOOD */}
        <Route
          path="received"
          element={
            <div className="space-y-6">
              <div>
                <h2 className="font-heading text-2xl font-bold text-dark-green">Received Food</h2>
                <p className="text-sm text-dark-green/70">
                  Review donation history and confirm safe delivery of received batches.
                </p>
              </div>

              <Card padding="p-0" className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-light-green/60 text-xs uppercase text-dark-green/75">
                      <tr>
                        <th className="px-5 py-3.5 font-semibold">Food Item</th>
                        <th className="px-5 py-3.5 font-semibold">Provider</th>
                        <th className="px-5 py-3.5 font-semibold">Received Quantity</th>
                        <th className="px-5 py-3.5 font-semibold">Date</th>
                        <th className="px-5 py-3.5 font-semibold text-right">Delivery Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-dark-green/10">
                      {received.map((item) => (
                        <tr key={item.id} className="hover:bg-cream/50">
                          <td className="px-5 py-4 font-medium text-dark-green">{item.foodName}</td>
                          <td className="px-5 py-4 text-dark-green/75">{item.provider}</td>
                          <td className="px-5 py-4 font-medium">{item.quantity}</td>
                          <td className="px-5 py-4 text-dark-green/75">{item.receivedDate}</td>
                          <td className="px-5 py-4 text-right">
                            {item.confirmed ? (
                              <StatusBadge status="Completed" />
                            ) : (
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => handleConfirmDelivery(item.id)}
                              >
                                Confirm Delivery
                              </Button>
                            )}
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

        {/* NGO PROFILE */}
        <Route
          path="profile"
          element={
            <div className="max-w-2xl space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-heading text-2xl font-bold text-dark-green">NGO Profile</h2>
                  <p className="text-sm text-dark-green/70">
                    Organization details, capacity, and verification status.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-light-green px-3.5 py-1.5 text-xs font-semibold text-primary">
                  <ShieldCheck className="h-4 w-4" />
                  {profile.verificationStatus}
                </span>
              </div>

              <Card>
                {profileSaved && (
                  <div className="mb-4 rounded-xl bg-light-green p-3 text-sm font-medium text-primary">
                    NGO profile saved to database successfully.
                  </div>
                )}
                {profileError && (
                  <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    {profileError}
                  </div>
                )}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setProfileError('');
                    setProfileSaved(false);
                    setSavingProfile(true);
                    try {
                      const latNum = profile.latitude !== '' ? parseFloat(profile.latitude) : null;
                      const lonNum = profile.longitude !== '' ? parseFloat(profile.longitude) : null;
                      const capNum =
                        profile.dailyCapacityMeals !== '' ? parseInt(profile.dailyCapacityMeals, 10) : null;
                      await usersApi.updateNgoProfile({
                        org_name: profile.orgName.trim(),
                        registration_no: profile.registrationNo?.trim() || null,
                        address: profile.address?.trim() || null,
                        city: profile.city?.trim() || null,
                        daily_capacity_meals: Number.isFinite(capNum) ? capNum : null,
                        latitude: Number.isFinite(latNum) ? latNum : null,
                        longitude: Number.isFinite(lonNum) ? lonNum : null,
                      });
                      setProfileSaved(true);
                    } catch (err) {
                      setProfileError(err.message || 'Failed to save NGO profile.');
                    } finally {
                      setSavingProfile(false);
                    }
                  }}
                  className="space-y-4"
                >
                  <FormInput
                    label="Organization Name"
                    name="orgName"
                    value={profile.orgName}
                    onChange={(e) => setProfile((p) => ({ ...p, orgName: e.target.value }))}
                  />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormInput
                      label="Registration Number"
                      name="registrationNo"
                      value={profile.registrationNo}
                      onChange={(e) =>
                        setProfile((p) => ({ ...p, registrationNo: e.target.value }))
                      }
                    />
                    <FormInput
                      label="Contact Person"
                      name="contactPerson"
                      value={profile.contactPerson}
                      onChange={(e) =>
                        setProfile((p) => ({ ...p, contactPerson: e.target.value }))
                      }
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormInput
                      label="Email"
                      name="email"
                      value={profile.email}
                      onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))}
                    />
                    <FormInput
                      label="Phone"
                      name="phone"
                      value={profile.phone}
                      onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormInput
                      label="Organization Address"
                      name="address"
                      value={profile.address}
                      onChange={(e) => setProfile((p) => ({ ...p, address: e.target.value }))}
                    />
                    <FormInput
                      label="City"
                      name="city"
                      value={profile.city}
                      onChange={(e) => setProfile((p) => ({ ...p, city: e.target.value }))}
                    />
                  </div>
                  <FormInput
                    label="Daily Meal Capacity"
                    name="dailyCapacityMeals"
                    type="number"
                    min="1"
                    placeholder="e.g. 200"
                    value={profile.dailyCapacityMeals}
                    onChange={(e) =>
                      setProfile((p) => ({ ...p, dailyCapacityMeals: e.target.value }))
                    }
                  />
                  <div className="space-y-2 rounded-xl border border-dark-green/10 bg-cream/40 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-dark-green">
                        Map Coordinates (Optional — enables Food Map marker)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (!navigator.geolocation) return;
                          navigator.geolocation.getCurrentPosition(
                            (pos) => {
                              setProfile((p) => ({
                                ...p,
                                latitude: pos.coords.latitude.toFixed(6),
                                longitude: pos.coords.longitude.toFixed(6),
                              }));
                            },
                            () => {
                              setProfileError('Location access denied. Enter coordinates manually.');
                            }
                          );
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-light-green px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary hover:text-white transition-colors"
                      >
                        <Map className="h-3.5 w-3.5" /> Use Current Location
                      </button>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <FormInput
                        label="Latitude"
                        name="latitude"
                        type="number"
                        step="any"
                        placeholder="e.g. 31.5204"
                        value={profile.latitude}
                        onChange={(e) => setProfile((p) => ({ ...p, latitude: e.target.value }))}
                      />
                      <FormInput
                        label="Longitude"
                        name="longitude"
                        type="number"
                        step="any"
                        placeholder="e.g. 74.3587"
                        value={profile.longitude}
                        onChange={(e) => setProfile((p) => ({ ...p, longitude: e.target.value }))}
                      />
                    </div>
                  </div>
                  <Button type="submit" variant="primary" disabled={savingProfile}>
                    {savingProfile ? 'Saving…' : 'Save NGO Profile'}
                  </Button>
                </form>
              </Card>
            </div>
          }
        />

        {/* DEMAND PREDICTION */}
        <Route
          path="demand"
          element={<DemandPredictionPanel />}
        />

        {/* IMPACT */}
        <Route
          path="impact"
          element={<ImpactDashboard />}
        />

        {/* FOOD MAP */}
        <Route
          path="map"
          element={
            <div className="space-y-4">
              <div>
                <h2 className="font-heading text-2xl font-bold text-dark-green">Food Map</h2>
                <p className="text-sm text-dark-green/70">
                  Nearby food providers and available surplus listings on OpenStreetMap.
                </p>
              </div>
              <FoodMap />
            </div>
          }
        />
      </Routes>

      {/* Request Food Modal */}
      <Modal
        isOpen={Boolean(requestTarget)}
        onClose={() => setRequestTarget(null)}
        title="Request Surplus Food"
        subtitle={requestTarget ? `${requestTarget.name} — ${requestTarget.provider}` : ''}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSubmitRequest} className="space-y-4">
          <FormInput
            label="Requested Quantity"
            name="requestQty"
            value={requestQty}
            onChange={(e) => setRequestQty(e.target.value)}
            error={requestError}
            required
          />
          <div className="flex justify-end gap-3">
            <Button variant="outline" size="sm" onClick={() => setRequestTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Submit Request
            </Button>
          </div>
        </form>
      </Modal>

      {/* Cancel Request Confirmation */}
      <ConfirmModal
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={async () => {
          try {
            await donationsApi.cancel(cancelTarget.id);
            setRequests((prev) =>
              prev.map((r) =>
                r.id === cancelTarget.id
                  ? { ...r, status: 'Cancelled', collectionStatus: 'Cancelled by NGO' }
                  : r
              )
            );
          } catch {
            // keep state unchanged if backend rejects
          }
        }}
        title="Cancel Food Request"
        message={
          cancelTarget
            ? `Are you sure you want to cancel your request for "${cancelTarget.foodName}"?`
            : ''
        }
        confirmLabel="Yes, Cancel Request"
      />
    </DashboardLayout>
  );
}
