import { useCallback, useEffect, useMemo, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  AlertCircle,
  BarChart3,
  Building2,
  CheckCircle2,
  HeartHandshake,
  LayoutDashboard,
  Map,
  MessageSquareWarning,
  Package,
  ShieldCheck,
  Trash2,
  Truck,
  Users,
} from 'lucide-react';
import DashboardLayout from '../../../components/dashboard/DashboardLayout';
import DashboardStatusBanner from '../../../components/dashboard/DashboardStatusBanner';
import StatusBadge from '../../../components/dashboard/StatusBadge';
import SearchFilterBar from '../../../components/dashboard/SearchFilterBar';
import ConfirmModal from '../../../components/dashboard/ConfirmModal';
import Modal from '../../../components/dashboard/Modal';
import EmptyState from '../../../components/dashboard/EmptyState';
import StatCard from '../../../components/common/StatCard';
import Card from '../../../components/common/Card';
import Button from '../../../components/common/Button';
import { FormSelect, FormTextArea } from '../../../components/common/FormInput';
import { admin as adminApi } from '../../../services/api';
import AnalyticsDashboard from '../../../components/common/AnalyticsDashboard';
import ImpactDashboard from '../../../components/common/ImpactDashboard';
import MatchingResearchPanel from '../../../components/common/MatchingResearchPanel';
import FoodMap from '../../../components/common/FoodMap';

const navItems = [
  { label: 'Overview', to: '/dashboard/admin', icon: LayoutDashboard, end: true },
  { label: 'User Management', to: '/dashboard/admin/users', icon: Users },
  { label: 'Verifications', to: '/dashboard/admin/verifications', icon: ShieldCheck },
  { label: 'Food Management', to: '/dashboard/admin/food', icon: Package },
  { label: 'Reports & Analytics', to: '/dashboard/admin/analytics', icon: BarChart3 },
  { label: 'Food Map', to: '/dashboard/admin/map', icon: Map },
  { label: 'Complaints', to: '/dashboard/admin/complaints', icon: MessageSquareWarning },
];

const ROLE_LABELS = {
  food_provider: 'Food Provider',
  ngo: 'NGO',
  volunteer: 'Volunteer',
  admin: 'Admin',
};

export default function AdminDashboard() {
  const [users, setUsers] = useState([]);
  const [verifications, setVerifications] = useState([]);
  const [foodListings, setFoodListings] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [serverStats, setServerStats] = useState(null);
  const [loadingData, setLoadingData] = useState(true);
  const [apiError, setApiError] = useState('');
  const [statsFailed, setStatsFailed] = useState(false);

  const loadData = useCallback(async () => {
    setLoadingData(true);
    setApiError('');
    setStatsFailed(false);
    try {
      const results = await Promise.allSettled([
        adminApi.stats(),
        adminApi.users(),
        adminApi.pendingOrgVerifications(),
        adminApi.foodItems(),
        adminApi.complaints(),
      ]);

      const labels = ['Platform Stats', 'Users', 'Verifications', 'Food Management', 'Complaints'];
      const errors = [];
      results.forEach((res, idx) => {
        if (res.status === 'rejected') {
          errors.push(`${labels[idx]}: ${res.reason?.message || 'Failed to fetch'}`);
        }
      });

      const [statsResult, usersResult, verResult, foodResult, compResult] = results;

      if (statsResult.status === 'fulfilled' && statsResult.value) {
        setServerStats(statsResult.value);
      } else if (statsResult.status === 'rejected') {
        setServerStats(null);
        setStatsFailed(true);
      }

      if (usersResult.status === 'fulfilled' && Array.isArray(usersResult.value)) {
        setUsers(
          usersResult.value.map((u) => ({
            id: u.id,
            name: u.full_name,
            organization: u.role === 'admin' ? 'Platform Admin' : u.full_name,
            email: u.email,
            role: ROLE_LABELS[u.role] || u.role,
            status: u.is_active ? 'Active' : 'Inactive',
            joinedDate: u.created_at ? u.created_at.slice(0, 10) : '',
          }))
        );
      }

      if (verResult.status === 'fulfilled' && Array.isArray(verResult.value)) {
        setVerifications(
          verResult.value.map((v) => ({
            id: v.id,
            name: v.org_name,
            type: 'NGO / Charity',
            registrationNo: v.registration_no || 'Pending',
            city: v.city || 'N/A',
            status:
              v.verification_status === 'verified'
                ? 'Verified'
                : v.verification_status === 'rejected'
                  ? 'Rejected'
                  : 'Pending',
          }))
        );
      }

      if (foodResult.status === 'fulfilled' && Array.isArray(foodResult.value)) {
        setFoodListings(
          foodResult.value.map((f) => ({
            id: f.id,
            name: f.name,
            provider: `Provider #${f.provider_id}`,
            category: f.category,
            quantity: `${f.quantity} ${f.unit}`,
            expiry: f.expiry_datetime ? f.expiry_datetime.slice(0, 10) : '',
            status: f.status === 'expired' ? 'Expired' : 'Fresh',
          }))
        );
      }

      if (compResult.status === 'fulfilled' && Array.isArray(compResult.value)) {
        setComplaints(
          compResult.value.map((c) => ({
            id: c.id,
            subject: c.subject,
            reporter: `User #${c.reporter_id}`,
            date: c.created_at ? c.created_at.slice(0, 10) : '',
            status:
              c.status === 'resolved'
                ? 'Resolved'
                : c.status === 'in_review'
                  ? 'In Review'
                  : 'Open',
            notes: c.admin_notes || '',
          }))
        );
      }

      if (errors.length > 0) {
        setApiError(errors.join(' | '));
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // User search/filter
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('All Roles');

  // Confirm modals
  const [toggleUserTarget, setToggleUserTarget] = useState(null);
  const [rejectVerifyTarget, setRejectVerifyTarget] = useState(null);
  const [removeListingTarget, setRemoveListingTarget] = useState(null);

  // Complaint modal
  const [complaintTarget, setComplaintTarget] = useState(null);
  const [complaintStatus, setComplaintStatus] = useState('Open');
  const [complaintNotes, setComplaintNotes] = useState('');

  const stats = useMemo(
    () => ({
      totalUsers: serverStats?.total_users ?? (statsFailed ? '—' : users.length),
      providers: serverStats?.food_providers ?? (statsFailed ? '—' : users.filter((u) => u.role === 'Food Provider').length),
      ngos: serverStats?.ngos ?? (statsFailed ? '—' : users.filter((u) => u.role === 'NGO').length),
      volunteers: serverStats?.volunteers ?? (statsFailed ? '—' : users.filter((u) => u.role === 'Volunteer').length),
      activeListings: serverStats?.active_food_listings ?? (statsFailed ? '—' : foodListings.filter((f) => f.status !== 'Expired').length),
      completedDonations: serverStats?.completed_donations ?? (statsFailed ? '—' : 0),
      pendingVerifications: serverStats?.pending_verifications ?? (statsFailed ? '—' : verifications.filter((v) => v.status === 'Pending').length),
    }),
    [serverStats, statsFailed, users, foodListings, verifications]
  );

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      const matchSearch =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.organization.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q);
      const matchRole = userRoleFilter === 'All Roles' || u.role === userRoleFilter;
      return matchSearch && matchRole;
    });
  }, [users, userSearch, userRoleFilter]);

  const handleToggleUserStatus = async (user) => {
    const nextIsActive = user.status !== 'Active';
    const nextStatus = nextIsActive ? 'Active' : 'Inactive';
    try {
      await adminApi.updateUser(user.id, { is_active: nextIsActive });
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, status: nextStatus } : u))
      );
    } catch {
      // ignore if admin tries to modify self
    }
  };

  const handleVerificationAction = async (id, status) => {
    const action = status === 'Verified' ? 'verify' : 'reject';
    try {
      await adminApi.decideOrgVerification(id, action);
      setVerifications((prev) => prev.map((v) => (v.id === id ? { ...v, status } : v)));
    } catch {
      // ignore
    }
  };

  const handleSaveComplaint = async (e) => {
    e.preventDefault();
    const backendStatus =
      complaintStatus === 'Resolved'
        ? 'resolved'
        : complaintStatus === 'In Review'
          ? 'in_review'
          : 'open';
    try {
      await adminApi.updateComplaint(complaintTarget.id, {
        status: backendStatus,
        admin_notes: complaintNotes,
      });
      setComplaints((prev) =>
        prev.map((c) =>
          c.id === complaintTarget.id
            ? { ...c, status: complaintStatus, notes: complaintNotes }
            : c
        )
      );
      setComplaintTarget(null);
    } catch {
      setComplaintTarget(null);
    }
  };

  return (
    <DashboardLayout
      roleTitle="Admin"
      roleSubtitle="Platform Administration & Governance"
      navItems={navItems}
      currentRolePath="/dashboard/admin"
    >
      <DashboardStatusBanner
        loading={loadingData}
        error={apiError}
        onRetry={loadData}
        loadingText="Loading platform statistics, users, and verifications…"
      />
      <Routes>
        {/* OVERVIEW */}
        <Route
          index
          element={
            <div className="space-y-6">
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard icon={Users} value={stats.totalUsers} label="Total Users" />
                <StatCard
                  icon={Building2}
                  value={stats.providers}
                  label="Food Providers"
                  accentColor="accent"
                />
                <StatCard icon={HeartHandshake} value={stats.ngos} label="Registered NGOs" />
                <StatCard
                  icon={Truck}
                  value={stats.volunteers}
                  label="Registered Volunteers"
                  accentColor="accent"
                />
              </div>

              <div className="grid gap-5 sm:grid-cols-3">
                <StatCard
                  icon={Package}
                  value={stats.activeListings}
                  label="Active Food Listings"
                />
                <StatCard
                  icon={CheckCircle2}
                  value={stats.completedDonations}
                  label="Completed Donations"
                />
                <StatCard
                  icon={AlertCircle}
                  value={stats.pendingVerifications}
                  label="Pending Verifications"
                  accentColor="accent"
                />
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-heading text-lg font-bold text-dark-green">
                    Platform Food Impact
                  </h2>
                  <Button variant="secondary" size="sm" to="/dashboard/admin/analytics">
                    Full Analytics
                  </Button>
                </div>
                <ImpactDashboard compact />
              </div>
            </div>
          }
        />

        {/* USER MANAGEMENT */}
        <Route
          path="users"
          element={
            <div className="space-y-6">
              <div>
                <h2 className="font-heading text-2xl font-bold text-dark-green">
                  User Management
                </h2>
                <p className="text-sm text-dark-green/70">
                  Search, filter by role, and activate or deactivate platform accounts.
                </p>
              </div>

              <SearchFilterBar
                searchValue={userSearch}
                onSearchChange={setUserSearch}
                searchPlaceholder="Search by name, organization, or email..."
                filters={[
                  {
                    label: 'Role',
                    value: userRoleFilter,
                    onChange: setUserRoleFilter,
                    options: ['All Roles', 'Food Provider', 'NGO', 'Volunteer'],
                  },
                ]}
                onReset={() => {
                  setUserSearch('');
                  setUserRoleFilter('All Roles');
                }}
              />

              {filteredUsers.length > 0 ? (
                <Card padding="p-0" className="overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-light-green/60 text-xs uppercase text-dark-green/75">
                        <tr>
                          <th className="px-5 py-3.5 font-semibold">User</th>
                          <th className="px-5 py-3.5 font-semibold">Organization</th>
                          <th className="px-5 py-3.5 font-semibold">Role</th>
                          <th className="px-5 py-3.5 font-semibold">Joined</th>
                          <th className="px-5 py-3.5 font-semibold">Status</th>
                          <th className="px-5 py-3.5 font-semibold text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-dark-green/10">
                        {filteredUsers.map((user) => (
                          <tr key={user.id} className="hover:bg-cream/50">
                            <td className="px-5 py-4">
                              <p className="font-medium text-dark-green">{user.name}</p>
                              <p className="text-xs text-dark-green/60">{user.email}</p>
                            </td>
                            <td className="px-5 py-4 text-dark-green/80">{user.organization}</td>
                            <td className="px-5 py-4">{user.role}</td>
                            <td className="px-5 py-4 text-dark-green/75">{user.joined}</td>
                            <td className="px-5 py-4">
                              <StatusBadge status={user.status} />
                            </td>
                            <td className="px-5 py-4 text-right">
                              <Button
                                variant={user.status === 'Active' ? 'outline' : 'primary'}
                                size="sm"
                                onClick={() => setToggleUserTarget(user)}
                              >
                                {user.status === 'Active' ? 'Deactivate' : 'Activate'}
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </Card>
              ) : (
                <EmptyState title="No users match your search" />
              )}
            </div>
          }
        />

        {/* VERIFICATION MANAGEMENT */}
        <Route
          path="verifications"
          element={
            <div className="space-y-6">
              <div>
                <h2 className="font-heading text-2xl font-bold text-dark-green">
                  Verification Management
                </h2>
                <p className="text-sm text-dark-green/70">
                  Review and approve or reject verification requests from Food Providers and NGOs.
                </p>
              </div>

              <Card padding="p-0" className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-light-green/60 text-xs uppercase text-dark-green/75">
                      <tr>
                        <th className="px-5 py-3.5 font-semibold">Organization</th>
                        <th className="px-5 py-3.5 font-semibold">Type</th>
                        <th className="px-5 py-3.5 font-semibold">City</th>
                        <th className="px-5 py-3.5 font-semibold">Submitted Document</th>
                        <th className="px-5 py-3.5 font-semibold">Status</th>
                        <th className="px-5 py-3.5 font-semibold text-right">Decision</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-dark-green/10">
                      {verifications.map((item) => (
                        <tr key={item.id} className="hover:bg-cream/50">
                          <td className="px-5 py-4 font-medium text-dark-green">{item.name}</td>
                          <td className="px-5 py-4">{item.type}</td>
                          <td className="px-5 py-4 text-dark-green/75">{item.city}</td>
                          <td className="px-5 py-4 text-xs text-dark-green/80">{item.documents}</td>
                          <td className="px-5 py-4">
                            <StatusBadge status={item.status} />
                          </td>
                          <td className="px-5 py-4 text-right">
                            {item.status === 'Pending' ? (
                              <div className="inline-flex gap-2">
                                <Button
                                  variant="primary"
                                  size="sm"
                                  onClick={() => handleVerificationAction(item.id, 'Verified')}
                                >
                                  Approve
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setRejectVerifyTarget(item)}
                                >
                                  Reject
                                </Button>
                              </div>
                            ) : (
                              <span className="text-xs text-dark-green/50">Processed</span>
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

        {/* FOOD MANAGEMENT */}
        <Route
          path="food"
          element={
            <div className="space-y-6">
              <div>
                <h2 className="font-heading text-2xl font-bold text-dark-green">
                  Food Listings & Safety Monitor
                </h2>
                <p className="text-sm text-dark-green/70">
                  Monitor active and expired food listings and remove inappropriate or unsafe
                  entries.
                </p>
              </div>

              <Card padding="p-0" className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-light-green/60 text-xs uppercase text-dark-green/75">
                      <tr>
                        <th className="px-5 py-3.5 font-semibold">Food Item</th>
                        <th className="px-5 py-3.5 font-semibold">Provider</th>
                        <th className="px-5 py-3.5 font-semibold">Category</th>
                        <th className="px-5 py-3.5 font-semibold">Quantity</th>
                        <th className="px-5 py-3.5 font-semibold">Expiry Date</th>
                        <th className="px-5 py-3.5 font-semibold">Status</th>
                        <th className="px-5 py-3.5 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-dark-green/10">
                      {foodListings.map((item) => (
                        <tr key={item.id} className="hover:bg-cream/50">
                          <td className="px-5 py-4 font-medium text-dark-green">{item.name}</td>
                          <td className="px-5 py-4 text-dark-green/75">{item.provider}</td>
                          <td className="px-5 py-4 text-dark-green/75">{item.category}</td>
                          <td className="px-5 py-4">{item.quantity}</td>
                          <td className="px-5 py-4 text-dark-green/75">{item.expiryDate}</td>
                          <td className="px-5 py-4">
                            <StatusBadge status={item.status} />
                          </td>
                          <td className="px-5 py-4 text-right">
                            <button
                              type="button"
                              onClick={() => setRemoveListingTarget(item)}
                              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Remove
                            </button>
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

        {/* REPORTS AND ANALYTICS — Live data from PostgreSQL */}
        <Route
          path="analytics"
          element={
            <div className="space-y-6">
              <AnalyticsDashboard />
              <MatchingResearchPanel />
            </div>
          }
        />

        {/* FOOD MAP */}
        <Route
          path="map"
          element={
            <div className="space-y-6">
              <div>
                <h2 className="font-heading text-2xl font-bold text-dark-green">Food Map</h2>
                <p className="text-sm text-dark-green/70">
                  Live map of food providers, NGOs, and available surplus food using
                  OpenStreetMap (free, open-source).
                </p>
              </div>
              <FoodMap />
            </div>
          }
        />

        {/* COMPLAINT MANAGEMENT */}
        <Route
          path="complaints"
          element={
            <div className="space-y-6">
              <div>
                <h2 className="font-heading text-2xl font-bold text-dark-green">
                  Complaint Management
                </h2>
                <p className="text-sm text-dark-green/70">
                  Review submitted issues, update resolution statuses, and maintain administrative
                  notes.
                </p>
              </div>

              <Card padding="p-0" className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-light-green/60 text-xs uppercase text-dark-green/75">
                      <tr>
                        <th className="px-5 py-3.5 font-semibold">Reporter</th>
                        <th className="px-5 py-3.5 font-semibold">Subject</th>
                        <th className="px-5 py-3.5 font-semibold">Date</th>
                        <th className="px-5 py-3.5 font-semibold">Admin Notes</th>
                        <th className="px-5 py-3.5 font-semibold">Status</th>
                        <th className="px-5 py-3.5 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-dark-green/10">
                      {complaints.map((cmp) => (
                        <tr key={cmp.id} className="hover:bg-cream/50">
                          <td className="px-5 py-4 font-medium text-dark-green">{cmp.reporter}</td>
                          <td className="px-5 py-4 text-dark-green/80">{cmp.subject}</td>
                          <td className="px-5 py-4 text-dark-green/75">{cmp.date}</td>
                          <td className="px-5 py-4 text-xs text-dark-green/70 max-w-xs">
                            {cmp.notes}
                          </td>
                          <td className="px-5 py-4">
                            <StatusBadge status={cmp.status} />
                          </td>
                          <td className="px-5 py-4 text-right">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setComplaintTarget(cmp);
                                setComplaintStatus(cmp.status);
                                setComplaintNotes(cmp.notes);
                              }}
                            >
                              Update
                            </Button>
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
      </Routes>

      {/* Confirm User Activate/Deactivate */}
      <ConfirmModal
        isOpen={Boolean(toggleUserTarget)}
        onClose={() => setToggleUserTarget(null)}
        onConfirm={() => handleToggleUserStatus(toggleUserTarget)}
        title={
          toggleUserTarget?.status === 'Active'
            ? 'Deactivate User Account'
            : 'Activate User Account'
        }
        message={
          toggleUserTarget
            ? `Are you sure you want to ${
                toggleUserTarget.status === 'Active' ? 'deactivate' : 'activate'
              } ${toggleUserTarget.name} (${toggleUserTarget.organization})?`
            : ''
        }
        confirmLabel={toggleUserTarget?.status === 'Active' ? 'Deactivate' : 'Activate'}
        variant={toggleUserTarget?.status === 'Active' ? 'danger' : 'primary'}
      />

      {/* Confirm Verification Reject */}
      <ConfirmModal
        isOpen={Boolean(rejectVerifyTarget)}
        onClose={() => setRejectVerifyTarget(null)}
        onConfirm={() => handleVerificationAction(rejectVerifyTarget.id, 'Rejected')}
        title="Reject Verification Request"
        message={
          rejectVerifyTarget
            ? `Reject verification for ${rejectVerifyTarget.name}?`
            : ''
        }
        confirmLabel="Reject"
      />

      {/* Confirm Listing Removal */}
      <ConfirmModal
        isOpen={Boolean(removeListingTarget)}
        onClose={() => setRemoveListingTarget(null)}
        onConfirm={async () => {
          try {
            await adminApi.removeFood(removeListingTarget.id);
            setFoodListings((prev) => prev.filter((f) => f.id !== removeListingTarget.id));
          } catch {
            // ignore
          }
        }}
        title="Remove Food Listing"
        message={
          removeListingTarget
            ? `Remove "${removeListingTarget.name}" from active platform listings?`
            : ''
        }
        confirmLabel="Remove Listing"
      />

      {/* Update Complaint Modal */}
      <Modal
        isOpen={Boolean(complaintTarget)}
        onClose={() => setComplaintTarget(null)}
        title="Update Complaint Record"
        subtitle={complaintTarget ? complaintTarget.subject : ''}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveComplaint} className="space-y-4">
          <FormSelect
            label="Complaint Status"
            name="complaintStatus"
            value={complaintStatus}
            onChange={(e) => setComplaintStatus(e.target.value)}
            options={[
              { value: 'Open', label: 'Open' },
              { value: 'In Review', label: 'In Review' },
              { value: 'Resolved', label: 'Resolved' },
            ]}
          />
          <FormTextArea
            label="Administrative Notes"
            name="complaintNotes"
            rows={3}
            value={complaintNotes}
            onChange={(e) => setComplaintNotes(e.target.value)}
          />
          <div className="flex justify-end gap-3">
            <Button variant="outline" size="sm" onClick={() => setComplaintTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Save Record
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
