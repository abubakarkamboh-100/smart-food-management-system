import { useCallback, useEffect, useMemo, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Building2,
  CalendarClock,
  CheckCircle2,
  Clock,
  Edit3,
  HeartHandshake,
  LayoutDashboard,
  Map,
  Package,
  Plus,
  Sparkles,
  Trash2,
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
import FormInput, { FormSelect } from '../../../components/common/FormInput';
import {
  donations as donationsApi,
  food as foodApi,
  notifications as notificationsApi,
  pickup as pickupApi,
  surplus as surplusApi,
  users as usersApi,
} from '../../../services/api';
import { useAuth } from '../../../contexts/AuthContext';
import { initialProviderProfile } from '../../../data/dashboardData';
import ImpactDashboard from '../../../components/common/ImpactDashboard';
import FoodMap from '../../../components/common/FoodMap';

const navItems = [
  { label: 'Overview', to: '/dashboard/provider', icon: LayoutDashboard, end: true },
  { label: 'Food Inventory', to: '/dashboard/provider/inventory', icon: Package },
  { label: 'Surplus Management', to: '/dashboard/provider/surplus', icon: Sparkles },
  { label: 'Donation Management', to: '/dashboard/provider/donations', icon: HeartHandshake },
  { label: 'Impact', to: '/dashboard/provider/impact', icon: HeartHandshake },
  { label: 'Food Map', to: '/dashboard/provider/map', icon: Map },
  { label: 'Business Profile', to: '/dashboard/provider/profile', icon: Building2 },
];

const categoryOptions = [
  'Prepared Meals',
  'Bakery',
  'Fruits',
  'Vegetables',
  'Packaged Food',
  'Dairy',
  'Dry Grains & Staples',
  'Beverages',
  'Other',
];

const unitOptions = [
  { value: 'kg', label: 'kg' },
  { value: 'boxes', label: 'boxes' },
  { value: 'loaves', label: 'loaves' },
  { value: 'liters', label: 'liters' },
  { value: 'packs', label: 'packs' },
];

const emptyItemForm = {
  name: '',
  category: 'Bakery',
  quantity: '',
  unit: 'kg',
  preparedDate: new Date().toISOString().slice(0, 10),
  expiryDate: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
  storageCondition: '',
};

function computeExpiryStatus(expiryDate) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(expiryDate);
  const diffDays = Math.ceil((exp - today) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return 'Expired';
  if (diffDays <= 1) return 'Expiring Soon';
  return 'Fresh';
}

function mapFoodFromApi(item) {
  const prepDate = item.preparation_datetime
    ? item.preparation_datetime.slice(0, 10)
    : '';
  const expDate = item.expiry_datetime ? item.expiry_datetime.slice(0, 10) : '';
  const statusMap = {
    available: 'Fresh',
    expiring_soon: 'Expiring Soon',
    expired: 'Expired',
    surplus: 'Fresh',
    reserved: 'Expiring Soon',
    donated: 'Fresh',
  };
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    quantity: Number(item.quantity),
    unit: item.unit,
    preparedDate: prepDate,
    expiryDate: expDate,
    expiryStatus: statusMap[item.status] || computeExpiryStatus(expDate),
    storageCondition: item.storage_condition || 'Standard storage',
    isSurplus: item.status === 'surplus',
    surplusQuantity: item.status === 'surplus' ? Number(item.quantity) : 0,
    donationStatus: item.status === 'surplus' ? 'Ready for Pickup' : 'Not Listed',
  };
}

function mapRequestFromApi(req) {
  const statusMap = {
    pending: 'Pending',
    approved: 'Approved',
    rejected: 'Rejected',
    cancelled: 'Cancelled',
    completed: 'Completed',
  };
  return {
    id: req.id,
    ngoName: `NGO #${req.requester_id}`,
    foodName: `Surplus #${req.surplus_food_id}`,
    requestedQty: `${req.requested_quantity} ${req.unit}`,
    scheduled: !!req.scheduled_at, pickupSchedule: req.scheduled_at ? new Date(req.scheduled_at).toLocaleString() : 'TBD',
    status: statusMap[req.status] || 'Pending',
  };
}

export default function ProviderDashboard() {
  const { user } = useAuth();
  const [inventory, setInventory] = useState([]);
  const [requests, setRequests] = useState([]);
  const [profile, setProfile] = useState({
    ...initialProviderProfile,
    contactPerson: user?.full_name || initialProviderProfile.contactPerson,
    email: user?.email || initialProviderProfile.email,
    phone: user?.phone || initialProviderProfile.phone,
    latitude: '',
    longitude: '',
  });
  const [loadingData, setLoadingData] = useState(true);
  const [apiError, setApiError] = useState('');
  const [notificationsList, setNotificationsList] = useState([]);

  // Pickup scheduling modal state
  const [scheduleTarget, setScheduleTarget] = useState(null);
  const [scheduleForm, setScheduleForm] = useState({
    date: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    time: '14:00',
    pickupAddress: '',
    notes: '',
  });
  const [scheduleError, setScheduleError] = useState('');
  const [scheduleSuccess, setScheduleSuccess] = useState('');
  const [scheduling, setScheduling] = useState(false);

  const loadData = useCallback(async () => {
    setLoadingData(true);
    setApiError('');
    try {
      const [foodData, reqData, provProfile, notifs] = await Promise.all([
        foodApi.my(),
        donationsApi.incoming(),
        usersApi.getProviderProfile().catch(() => null),
        notificationsApi.list().catch(() => []),
      ]);
      setInventory(Array.isArray(foodData) ? foodData.map(mapFoodFromApi) : []);
      setRequests(Array.isArray(reqData) ? reqData.map(mapRequestFromApi) : []);
      setNotificationsList(Array.isArray(notifs) ? notifs : []);
      if (provProfile) {
        setProfile((prev) => ({
          ...prev,
          businessName: provProfile.business_name || prev.businessName,
          businessType: provProfile.business_type || prev.businessType,
          address: provProfile.address || prev.address,
          city: provProfile.city || prev.city,
          latitude: provProfile.latitude != null ? String(provProfile.latitude) : '',
          longitude: provProfile.longitude != null ? String(provProfile.longitude) : '',
        }));
      }
    } catch (err) {
      setApiError(err.message || 'Failed to load provider dashboard data.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Inventory filter state
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All Categories');
  const [expiryFilter, setExpiryFilter] = useState('All Statuses');

  // Add/Edit modal state
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [itemForm, setItemForm] = useState(emptyItemForm);
  const [itemErrors, setItemErrors] = useState({});

  // Delete / Reject confirmations
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [rejectTarget, setRejectTarget] = useState(null);

  // Surplus preparation modal
  const [surplusTarget, setSurplusTarget] = useState(null);
  const [surplusQty, setSurplusQty] = useState('');
  const [surplusError, setSurplusError] = useState('');

  // Profile form state
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileErrors, setProfileErrors] = useState({});

  const stats = useMemo(() => {
    const total = inventory.length;
    const available = inventory.filter((i) => i.expiryStatus !== 'Expired').length;
    const expiring = inventory.filter((i) => i.expiryStatus === 'Expiring Soon').length;
    const surplus = inventory.filter((i) => i.isSurplus).length;
    const completed = requests.filter((r) => r.status === 'Completed').length;
    return { total, available, expiring, surplus, completed };
  }, [inventory, requests]);

  const filteredInventory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((item) => {
      const matchSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.storageCondition.toLowerCase().includes(q);
      const matchCategory =
        categoryFilter === 'All Categories' || item.category === categoryFilter;
      const matchExpiry =
        expiryFilter === 'All Statuses' || item.expiryStatus === expiryFilter;
      return matchSearch && matchCategory && matchExpiry;
    });
  }, [inventory, search, categoryFilter, expiryFilter]);

  const openAddModal = () => {
    setEditingId(null);
    setItemForm(emptyItemForm);
    setItemErrors({});
    setItemModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingId(item.id);
    setItemForm({
      name: item.name,
      category: item.category,
      quantity: String(item.quantity),
      unit: item.unit,
      preparedDate: item.preparedDate,
      expiryDate: item.expiryDate,
      storageCondition: item.storageCondition,
    });
    setItemErrors({});
    setItemModalOpen(true);
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!itemForm.name.trim()) errs.name = 'Food name is required.';
    if (!itemForm.quantity || Number(itemForm.quantity) <= 0) {
      errs.quantity = 'Enter a valid positive quantity.';
    }
    if (!itemForm.preparedDate) errs.preparedDate = 'Preparation date is required.';
    if (!itemForm.expiryDate) errs.expiryDate = 'Expiry date is required.';
    if (!itemForm.storageCondition.trim()) {
      errs.storageCondition = 'Storage condition is required.';
    }
    if (Object.keys(errs).length > 0) {
      setItemErrors(errs);
      return;
    }

    const payload = {
      name: itemForm.name.trim(),
      category: itemForm.category,
      quantity: Number(itemForm.quantity),
      unit: itemForm.unit,
      preparation_datetime: `${itemForm.preparedDate}T08:00:00Z`,
      expiry_datetime: `${itemForm.expiryDate}T20:00:00Z`,
      storage_condition: itemForm.storageCondition.trim(),
    };

    try {
      if (editingId) {
        const updated = await foodApi.update(editingId, payload);
        setInventory((prev) =>
          prev.map((item) => (item.id === editingId ? mapFoodFromApi(updated) : item))
        );
      } else {
        const created = await foodApi.create(payload);
        setInventory((prev) => [mapFoodFromApi(created), ...prev]);
      }
      setItemModalOpen(false);
    } catch (err) {
      setItemErrors({ name: err.message || 'Failed to save food item.' });
    }
  };

  const handleOpenSurplusModal = (item) => {
    setSurplusTarget(item);
    setSurplusQty(String(item.surplusQuantity || Math.min(item.quantity, 10)));
    setSurplusError('');
  };

  const handleSaveSurplus = async (e) => {
    e.preventDefault();
    const qty = Number(surplusQty);
    if (!qty || qty <= 0 || qty > surplusTarget.quantity) {
      setSurplusError(`Enter a quantity between 1 and ${surplusTarget.quantity}.`);
      return;
    }
    try {
      await surplusApi.create({
        food_item_id: surplusTarget.id,
        surplus_quantity: qty,
        unit: surplusTarget.unit,
      });
      setInventory((prev) =>
        prev.map((item) =>
          item.id === surplusTarget.id
            ? {
                ...item,
                isSurplus: true,
                surplusQuantity: qty,
                donationStatus: 'Ready for Pickup',
              }
            : item
        )
      );
      setSurplusTarget(null);
    } catch (err) {
      setSurplusError(err.message || 'Failed to list surplus.');
    }
  };

  const handleRequestAction = async (id, status) => {
    const action = status === 'Approved' ? 'approve' : 'reject';
    try {
      await donationsApi.decide(id, action);
      setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    } catch (err) {
      setApiError(err.message || 'Failed to update request.');
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!profile.businessName.trim()) errs.businessName = 'Business name is required.';
    if (!profile.contactPerson.trim()) errs.contactPerson = 'Contact person is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email.trim())) {
      errs.email = 'Valid email is required.';
    }
    if (!profile.phone.trim()) errs.phone = 'Phone number is required.';
    if (!profile.address.trim()) errs.address = 'Address is required.';
    if (Object.keys(errs).length > 0) {
      setProfileErrors(errs);
      setProfileSaved(false);
      return;
    }
    try {
      const latNum = profile.latitude !== '' ? parseFloat(profile.latitude) : null;
      const lonNum = profile.longitude !== '' ? parseFloat(profile.longitude) : null;
      await usersApi.updateProviderProfile({
        business_name: profile.businessName.trim(),
        business_type: profile.businessType,
        address: profile.address.trim(),
        city: profile.city?.trim() || null,
        latitude: Number.isFinite(latNum) ? latNum : null,
        longitude: Number.isFinite(lonNum) ? lonNum : null,
      });
      setProfileErrors({});
      setProfileSaved(true);
    } catch (err) {
      setProfileErrors({ businessName: err.message || 'Failed to save profile.' });
      setProfileSaved(false);
    }
  };

  return (
    <DashboardLayout
      roleTitle="Food Provider"
      roleSubtitle={profile.businessName}
      navItems={navItems}
      currentRolePath="/dashboard/provider"
    >
      <DashboardStatusBanner
        loading={loadingData}
        error={apiError}
        onRetry={loadData}
        loadingText="Loading food inventory and donation requests…"
      />
      <Routes>
        {/* OVERVIEW */}
        <Route
          index
          element={
            <div className="space-y-6">
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
                <StatCard icon={Package} value={stats.total} label="Total Food Items" />
                <StatCard icon={CheckCircle2} value={stats.available} label="Available Stock" />
                <StatCard
                  icon={Clock}
                  value={stats.expiring}
                  label="Expiring Soon"
                  accentColor="accent"
                />
                <StatCard icon={Sparkles} value={stats.surplus} label="Surplus Food" />
                <StatCard
                  icon={HeartHandshake}
                  value={stats.completed}
                  label="Completed Donations"
                  accentColor="accent"
                />
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                  <div className="flex items-center justify-between">
                    <h2 className="font-heading text-lg font-bold text-dark-green">
                      Expiring & Surplus Priority
                    </h2>
                    <Button variant="secondary" size="sm" to="/dashboard/provider/inventory">
                      Manage Inventory
                    </Button>
                  </div>
                  <div className="mt-4 space-y-3">
                    {inventory.slice(0, 4).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between rounded-xl border border-dark-green/10 bg-cream/50 p-3.5"
                      >
                        <div>
                          <p className="text-sm font-semibold text-dark-green">{item.name}</p>
                          <p className="text-xs text-dark-green/65">
                            {item.quantity} {item.unit} • Expires: {item.expiryDate}
                          </p>
                        </div>
                        <StatusBadge status={item.expiryStatus} />
                      </div>
                    ))}
                  </div>
                </Card>

                <Card>
                  <div className="flex items-center justify-between">
                    <h2 className="font-heading text-lg font-bold text-dark-green">
                      Recent Donation Requests
                    </h2>
                    <Button variant="secondary" size="sm" to="/dashboard/provider/donations">
                      View All
                    </Button>
                  </div>
                  <div className="mt-4 space-y-3">
                    {requests.map((req) => (
                      <div
                        key={req.id}
                        className="flex items-center justify-between rounded-xl border border-dark-green/10 bg-cream/50 p-3.5"
                      >
                        <div>
                          <p className="text-sm font-semibold text-dark-green">{req.ngoName}</p>
                          <p className="text-xs text-dark-green/65">
                            {req.foodName} ({req.requestedQty})
                          </p>
                        </div>
                        <StatusBadge status={req.status} />
                      </div>
                    ))}
                  </div>
                </Card>
              </div>

              {/* Expiry & System Notifications */}
              {notificationsList.length > 0 && (
                <Card>
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-dark-green">
                      <Bell className="h-5 w-5 text-accent-dark" />
                      Expiry & Activity Notifications
                    </h2>
                    {notificationsList.some((n) => !n.is_read) && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                          try {
                            await notificationsApi.markAllRead();
                            setNotificationsList((prev) =>
                              prev.map((n) => ({ ...n, is_read: true }))
                            );
                          } catch (err) {
                            setApiError(err.message || 'Failed to mark notifications as read.');
                          }
                        }}
                      >
                        Mark All Read
                      </Button>
                    )}
                  </div>
                  <div className="mt-4 space-y-2.5">
                    {notificationsList.slice(0, 5).map((n) => (
                      <div
                        key={n.id}
                        className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 text-sm ${
                          n.is_read
                            ? 'border-dark-green/10 bg-cream/40 text-dark-green/70'
                            : 'border-accent/30 bg-accent/10 text-dark-green'
                        }`}
                      >
                        <div>
                          <p className="font-semibold">{n.title}</p>
                          <p className="mt-0.5 text-xs">{n.body}</p>
                        </div>
                        {!n.is_read && (
                          <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-white">
                            New
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          }
        />

        {/* FOOD INVENTORY */}
        <Route
          path="inventory"
          element={
            <div className="space-y-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-heading text-2xl font-bold text-dark-green">
                    Food Inventory
                  </h2>
                  <p className="text-sm text-dark-green/70">
                    Add, update, and monitor food stock batches and expiry windows.
                  </p>
                </div>
                <Button variant="primary" onClick={openAddModal}>
                  <Plus className="h-4 w-4" />
                  Add Food Item
                </Button>
              </div>

              <SearchFilterBar
                searchValue={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search food name or storage condition..."
                filters={[
                  {
                    label: 'Category',
                    value: categoryFilter,
                    onChange: setCategoryFilter,
                    options: ['All Categories', ...categoryOptions],
                  },
                  {
                    label: 'Expiry Status',
                    value: expiryFilter,
                    onChange: setExpiryFilter,
                    options: ['All Statuses', 'Fresh', 'Expiring Soon', 'Expired'],
                  },
                ]}
                onReset={() => {
                  setSearch('');
                  setCategoryFilter('All Categories');
                  setExpiryFilter('All Statuses');
                }}
              />

              {filteredInventory.length > 0 ? (
                <Card padding="p-0" className="overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-light-green/60 text-xs uppercase text-dark-green/75">
                        <tr>
                          <th className="px-5 py-3.5 font-semibold">Food Item</th>
                          <th className="px-5 py-3.5 font-semibold">Category</th>
                          <th className="px-5 py-3.5 font-semibold">Quantity</th>
                          <th className="px-5 py-3.5 font-semibold">Prepared</th>
                          <th className="px-5 py-3.5 font-semibold">Expiry Date</th>
                          <th className="px-5 py-3.5 font-semibold">Storage</th>
                          <th className="px-5 py-3.5 font-semibold">Status</th>
                          <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-dark-green/10">
                        {filteredInventory.map((item) => (
                          <tr key={item.id} className="hover:bg-cream/50">
                            <td className="px-5 py-4 font-medium text-dark-green">{item.name}</td>
                            <td className="px-5 py-4 text-dark-green/75">{item.category}</td>
                            <td className="px-5 py-4 font-medium">
                              {item.quantity} {item.unit}
                            </td>
                            <td className="px-5 py-4 text-dark-green/75">{item.preparedDate}</td>
                            <td className="px-5 py-4 text-dark-green/75">{item.expiryDate}</td>
                            <td className="px-5 py-4 text-xs text-dark-green/75 max-w-[180px]">
                              {item.storageCondition}
                            </td>
                            <td className="px-5 py-4">
                              <StatusBadge status={item.expiryStatus} />
                            </td>
                            <td className="px-5 py-4 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(item)}
                                  className="rounded-lg p-1.5 text-primary hover:bg-light-green"
                                  aria-label={`Edit ${item.name}`}
                                >
                                  <Edit3 className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(item)}
                                  className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
                                  aria-label={`Delete ${item.name}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              ) : (
                <EmptyState
                  title="No inventory items match your filters"
                  actionLabel="Reset Filters"
                  onAction={() => {
                    setSearch('');
                    setCategoryFilter('All Categories');
                    setExpiryFilter('All Statuses');
                  }}
                />
              )}
            </div>
          }
        />

        {/* SURPLUS MANAGEMENT */}
        <Route
          path="surplus"
          element={
            <div className="space-y-6">
              <div>
                <h2 className="font-heading text-2xl font-bold text-dark-green">
                  Surplus Management
                </h2>
                <p className="text-sm text-dark-green/70">
                  Identify surplus quantities from active stock and prepare them for NGO
                  redistribution.
                </p>
              </div>

              <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {inventory
                  .filter((i) => i.expiryStatus !== 'Expired')
                  .map((item) => (
                    <Card key={item.id} hover className="flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold text-primary">
                            {item.category}
                          </span>
                          <StatusBadge
                            status={item.isSurplus ? item.donationStatus : 'Not Listed'}
                          />
                        </div>
                        <h3 className="mt-2 font-heading text-lg font-bold text-dark-green">
                          {item.name}
                        </h3>
                        <p className="mt-2 text-sm text-dark-green/75">
                          Total Stock: <strong>{item.quantity}</strong> {item.unit}
                        </p>
                        <p className="mt-1 text-sm text-dark-green/75">
                          Surplus Allocated:{' '}
                          <strong className="text-primary">
                            {item.isSurplus ? `${item.surplusQuantity} ${item.unit}` : 'None yet'}
                          </strong>
                        </p>
                        <p className="mt-1 text-xs text-dark-green/60">
                          Expires: {item.expiryDate}
                        </p>
                      </div>

                      <div className="mt-5 pt-4 border-t border-dark-green/10">
                        <Button
                          variant={item.isSurplus ? 'secondary' : 'primary'}
                          size="sm"
                          className="w-full"
                          onClick={() => handleOpenSurplusModal(item)}
                        >
                          {item.isSurplus ? 'Update Surplus Quantity' : 'Prepare Surplus Listing'}
                        </Button>
                      </div>
                    </Card>
                  ))}
              </div>
            </div>
          }
        />

        {/* DONATION MANAGEMENT */}
        <Route
          path="donations"
          element={
            <div className="space-y-6">
              <div>
                <h2 className="font-heading text-2xl font-bold text-dark-green">
                  Donation Management
                </h2>
                <p className="text-sm text-dark-green/70">
                  Review incoming NGO requests, manage pickup schedules, and track completed
                  donations.
                </p>
              </div>

              {scheduleSuccess && (
                <div className="flex items-center gap-2 rounded-xl border border-primary/20 bg-light-green p-3.5 text-sm font-medium text-primary">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{scheduleSuccess}</span>
                </div>
              )}

              <Card padding="p-0" className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-light-green/60 text-xs uppercase text-dark-green/75">
                      <tr>
                        <th className="px-5 py-3.5 font-semibold">NGO</th>
                        <th className="px-5 py-3.5 font-semibold">Food Item</th>
                        <th className="px-5 py-3.5 font-semibold">Quantity</th>
                        <th className="px-5 py-3.5 font-semibold">Pickup Schedule</th>
                        <th className="px-5 py-3.5 font-semibold">Status</th>
                        <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-dark-green/10">
                      {requests.map((req) => (
                        <tr key={req.id} className="hover:bg-cream/50">
                          <td className="px-5 py-4 font-medium text-dark-green">{req.ngoName}</td>
                          <td className="px-5 py-4 text-dark-green/80">{req.foodName}</td>
                          <td className="px-5 py-4">{req.requestedQty}</td>
                          <td className="px-5 py-4 text-dark-green/75">{req.pickupSchedule}</td>
                          <td className="px-5 py-4">
                            <StatusBadge status={req.status} />
                          </td>
                          <td className="px-5 py-4 text-right">
                            {req.status === 'Pending' ? (
                              <div className="inline-flex gap-2">
                                <Button
                                  variant="primary"
                                  size="sm"
                                  onClick={() => handleRequestAction(req.id, 'Approved')}
                                >
                                  Accept
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setRejectTarget(req)}
                                >
                                  Reject
                                </Button>
                              </div>
                            ) : req.status === 'Approved' ? (
                              req.scheduled ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-light-green px-2.5 py-1 text-xs font-semibold text-primary">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Pickup Scheduled
                                </span>
                              ) : (
                                <Button
                                  variant="accent"
                                  size="sm"
                                  onClick={() => {
                                    setScheduleTarget(req);
                                    setScheduleError('');
                                    setScheduleForm((prev) => ({
                                      ...prev,
                                      pickupAddress: prev.pickupAddress || profile.address || '',
                                    }));
                                  }}
                                >
                                  <CalendarClock className="mr-1.5 h-3.5 w-3.5" />
                                  Schedule Pickup
                                </Button>
                              )
                            ) : (
                              <span className="text-xs text-dark-green/50">Recorded</span>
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

        {/* PROFILE */}
        <Route
          path="profile"
          element={
            <div className="max-w-2xl space-y-6">
              <div>
                <h2 className="font-heading text-2xl font-bold text-dark-green">
                  Business Profile
                </h2>
                <p className="text-sm text-dark-green/70">
                  Manage your food provider business, contact, and pickup address details.
                </p>
              </div>

              <Card>
                {profileSaved && (
                  <div className="mb-5 flex items-center gap-2 rounded-xl border border-primary/20 bg-light-green p-3.5 text-sm text-primary font-medium">
                    <CheckCircle2 className="h-4 w-4" />
                    Profile updated in current session.
                  </div>
                )}

                <form onSubmit={handleSaveProfile} className="space-y-4">
                  <FormInput
                    label="Business Name"
                    name="businessName"
                    value={profile.businessName}
                    onChange={(e) =>
                      setProfile((p) => ({ ...p, businessName: e.target.value }))
                    }
                    error={profileErrors.businessName}
                    required
                  />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormInput
                      label="Business Type"
                      name="businessType"
                      value={profile.businessType}
                      onChange={(e) =>
                        setProfile((p) => ({ ...p, businessType: e.target.value }))
                      }
                    />
                    <FormInput
                      label="Contact Person"
                      name="contactPerson"
                      value={profile.contactPerson}
                      onChange={(e) =>
                        setProfile((p) => ({ ...p, contactPerson: e.target.value }))
                      }
                      error={profileErrors.contactPerson}
                      required
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormInput
                      label="Email"
                      name="email"
                      type="email"
                      value={profile.email}
                      onChange={(e) => setProfile((p) => ({ ...p, email: e.target.value }))}
                      error={profileErrors.email}
                      required
                    />
                    <FormInput
                      label="Phone Number"
                      name="phone"
                      value={profile.phone}
                      onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
                      error={profileErrors.phone}
                      required
                    />
                  </div>
                  <FormInput
                    label="Business Pickup Address"
                    name="address"
                    value={profile.address}
                    onChange={(e) => setProfile((p) => ({ ...p, address: e.target.value }))}
                    error={profileErrors.address}
                    required
                  />
                  <FormInput
                    label="City"
                    name="city"
                    value={profile.city}
                    onChange={(e) => setProfile((p) => ({ ...p, city: e.target.value }))}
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
                              setProfileErrors((prev) => ({
                                ...prev,
                                latitude: 'Location access denied. Enter coordinates manually.',
                              }));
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
                        error={profileErrors.latitude}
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
                  <Button type="submit" variant="primary">
                    Save Profile Changes
                  </Button>
                </form>
              </Card>
            </div>
          }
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
                  Verified NGOs and active surplus listings on OpenStreetMap.
                </p>
              </div>
              <FoodMap />
            </div>
          }
        />
      </Routes>

      {/* Add / Edit Food Modal */}
      <Modal
        isOpen={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        title={editingId ? 'Edit Food Item' : 'Add Food Item'}
        subtitle="Enter batch quantity, preparation, expiry, and storage details."
      >
        <form onSubmit={handleSaveItem} className="space-y-4">
          <FormInput
            label="Food Name"
            name="name"
            value={itemForm.name}
            onChange={(e) => setItemForm((f) => ({ ...f, name: e.target.value }))}
            error={itemErrors.name}
            required
          />
          <FormSelect
            label="Category"
            name="category"
            value={itemForm.category}
            onChange={(e) => setItemForm((f) => ({ ...f, category: e.target.value }))}
            options={categoryOptions.map((c) => ({ value: c, label: c }))}
          />
          <div className="grid grid-cols-2 gap-4">
            <FormInput
              label="Quantity"
              name="quantity"
              type="number"
              min="1"
              value={itemForm.quantity}
              onChange={(e) => setItemForm((f) => ({ ...f, quantity: e.target.value }))}
              error={itemErrors.quantity}
              required
            />
            <FormSelect
              label="Unit"
              name="unit"
              value={itemForm.unit}
              onChange={(e) => setItemForm((f) => ({ ...f, unit: e.target.value }))}
              options={unitOptions}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <FormInput
              label="Preparation Date"
              name="preparedDate"
              type="date"
              value={itemForm.preparedDate}
              onChange={(e) => setItemForm((f) => ({ ...f, preparedDate: e.target.value }))}
              error={itemErrors.preparedDate}
              required
            />
            <FormInput
              label="Expiry Date"
              name="expiryDate"
              type="date"
              value={itemForm.expiryDate}
              onChange={(e) => setItemForm((f) => ({ ...f, expiryDate: e.target.value }))}
              error={itemErrors.expiryDate}
              required
            />
          </div>
          <FormInput
            label="Storage Condition"
            name="storageCondition"
            value={itemForm.storageCondition}
            onChange={(e) =>
              setItemForm((f) => ({ ...f, storageCondition: e.target.value }))
            }
            placeholder="e.g. Refrigerated Cold Room (4°C)"
            error={itemErrors.storageCondition}
            required
          />
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" size="sm" onClick={() => setItemModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              {editingId ? 'Save Changes' : 'Add Item'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Surplus Modal */}
      <Modal
        isOpen={Boolean(surplusTarget)}
        onClose={() => setSurplusTarget(null)}
        title="Prepare Surplus Food"
        subtitle={surplusTarget ? `Item: ${surplusTarget.name}` : ''}
        maxWidth="max-w-md"
      >
        {surplusTarget && (
          <form onSubmit={handleSaveSurplus} className="space-y-4">
            <FormInput
              label={`Surplus Quantity (Max ${surplusTarget.quantity} ${surplusTarget.unit})`}
              name="surplusQty"
              type="number"
              min="1"
              max={surplusTarget.quantity}
              value={surplusQty}
              onChange={(e) => setSurplusQty(e.target.value)}
              error={surplusError}
              required
            />
            <div className="flex justify-end gap-3">
              <Button variant="outline" size="sm" onClick={() => setSurplusTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Mark as Surplus
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          try {
            await foodApi.delete(deleteTarget.id);
            setInventory((prev) => prev.filter((item) => item.id !== deleteTarget.id));
          } catch (err) {
            setApiError(err.message || 'Failed to delete item.');
          }
        }}
        title="Delete Food Item"
        message={
          deleteTarget
            ? `Are you sure you want to remove "${deleteTarget.name}" from your inventory?`
            : ''
        }
        confirmLabel="Delete Item"
      />

      {/* Schedule Pickup Modal */}
      <Modal
        isOpen={Boolean(scheduleTarget)}
        onClose={() => setScheduleTarget(null)}
        title="Schedule Pickup"
        subtitle={
          scheduleTarget
            ? `${scheduleTarget.ngoName} — ${scheduleTarget.requestedQty}`
            : ''
        }
        maxWidth="max-w-md"
      >
        {scheduleTarget && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!scheduleForm.date || !scheduleForm.time) {
                setScheduleError('Please select a pickup date and time.');
                return;
              }
              if (!scheduleForm.pickupAddress.trim()) {
                setScheduleError('Please enter a pickup address.');
                return;
              }
              const scheduledAt = new Date(`${scheduleForm.date}T${scheduleForm.time}:00`);
              if (Number.isNaN(scheduledAt.getTime())) {
                setScheduleError('Invalid date or time.');
                return;
              }
              setScheduling(true);
              setScheduleError('');
              try {
                await pickupApi.createSchedule({
                  donation_request_id: scheduleTarget.id,
                  scheduled_at: scheduledAt.toISOString(),
                  pickup_address: scheduleForm.pickupAddress.trim(),
                  notes: scheduleForm.notes.trim() || null,
                });
                setRequests((prev) =>
                  prev.map((r) =>
                    r.id === scheduleTarget.id
                      ? {
                          ...r,
                          scheduled: true,
                          pickupSchedule: `${scheduleForm.date} ${scheduleForm.time}`,
                        }
                      : r
                  )
                );
                setScheduleSuccess(
                  `Pickup scheduled for ${scheduleForm.date} at ${scheduleForm.time}. Volunteer delivery task created.`
                );
                setScheduleTarget(null);
              } catch (err) {
                setScheduleError(err.message || 'Failed to schedule pickup.');
              } finally {
                setScheduling(false);
              }
            }}
            className="space-y-4"
          >
            {scheduleError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {scheduleError}
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <FormInput
                label="Pickup Date"
                name="scheduleDate"
                type="date"
                value={scheduleForm.date}
                onChange={(e) => setScheduleForm((p) => ({ ...p, date: e.target.value }))}
                required
              />
              <FormInput
                label="Pickup Time"
                name="scheduleTime"
                type="time"
                value={scheduleForm.time}
                onChange={(e) => setScheduleForm((p) => ({ ...p, time: e.target.value }))}
                required
              />
            </div>
            <FormInput
              label="Pickup Address"
              name="pickupAddress"
              value={scheduleForm.pickupAddress}
              onChange={(e) => setScheduleForm((p) => ({ ...p, pickupAddress: e.target.value }))}
              placeholder="Street, area, city"
              required
            />
            <FormInput
              label="Notes (Optional)"
              name="scheduleNotes"
              value={scheduleForm.notes}
              onChange={(e) => setScheduleForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Gate instructions, contact person..."
            />
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="outline" size="sm" onClick={() => setScheduleTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={scheduling}>
                {scheduling ? 'Scheduling…' : 'Confirm Schedule'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Reject Request Confirmation */}
      <ConfirmModal
        isOpen={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        onConfirm={() => handleRequestAction(rejectTarget.id, 'Rejected')}
        title="Reject Donation Request"
        message={
          rejectTarget
            ? `Reject the request from ${rejectTarget.ngoName} for ${rejectTarget.foodName}?`
            : ''
        }
        confirmLabel="Reject Request"
      />
    </DashboardLayout>
  );
}
