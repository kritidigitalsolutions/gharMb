import './AdminDataResponsive.css';
import './UserAccountsTable.css';
import React, { useState, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import AdminLoader from '../components/common/AdminLoader';
import {
  Users,
  UserCheck,
  UserX,
  Plus,
  Search,
  Filter,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Lock,
  Unlock,
  Eye,
  Edit3,
  X,
  XCircle,
  Copy,
  Check,
  ExternalLink,
  FileText,
  Clock,
  Building2,
  Building,
  MapPin,
  Award,
  Phone,
  Mail,
  Calendar,
  AlertTriangle,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Info,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  UserMinus,
  Sparkles,
  Home,
  CheckCheck,
  Star
} from 'lucide-react';
import API from '../api/api';
import Badge from '../components/ui/Badge';

const compactUserQuery = '(max-width: 1023px)';
const getCompactUserView = () => typeof window !== 'undefined' && window.matchMedia(compactUserQuery).matches;
function subscribeCompactUserView(callback) {
  const media = window.matchMedia(compactUserQuery);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

const UserManagement = () => {
  const compactUserView = useSyncExternalStore(subscribeCompactUserView, getCompactUserView, () => false);
  // Core Directory State
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const userTableScrollRef = useRef(null);
  const [showUserColumns, setShowUserColumns] = useState(false);
  const [expandedUserId, setExpandedUserId] = useState(null);

  // Inspector Drawer State
  const [selectedUser, setSelectedUser] = useState(null);
  const [userDrawerTab, setUserDrawerTab] = useState('Overview');
  const [realProperties, setRealProperties] = useState([]);
  const [realEnquiries, setRealEnquiries] = useState({
    sent: { property: [], developer: [] },
    received: { property: [], developer: [] }
  });
  const [realRatings, setRealRatings] = useState({
    averageRating: 0,
    totalReviews: 0,
    breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
    reviews: []
  });
  const [isDrawerLoading, setIsDrawerLoading] = useState(false);

  // Search & Filter Controls
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('All'); // 'All' | 'Buyer' | 'Seller' | 'Agent' | 'Builder'
  const [statusFilter, setStatusFilter] = useState('All'); // 'All' | 'Active' | 'Blocked' | 'Unverified'

  // Sorting & Pagination
  const [sortField, setSortField] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Modals (Rendered strictly when requested)
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);
  const [isEditUserModalOpen, setIsEditUserModalOpen] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [userToDelete, setUserToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectingUser, setRejectingUser] = useState(null);
  const [rejectReason, setRejectReason] = useState('Document verification incomplete or mismatch');
  const [isSubmittingReject, setIsSubmittingReject] = useState(false);

  // Non-blocking Toast Feedback (Replaces browser alert/confirm)
  const [toast, setToast] = useState(null);
  const toastTimeoutRef = useRef(null);

  const showToast = (message, type = 'success') => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToast({ message, type });
    toastTimeoutRef.current = setTimeout(() => {
      setToast(null);
    }, 3800);
  };

  // Add User Form State
  const [newUser, setNewUser] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'Buyer',
    status: 'Active',
    isVerified: false,
    adminNote: '',
  });

  // Edit User Form State
  const [editUserData, setEditUserData] = useState({
    id: '',
    name: '',
    email: '',
    phone: '',
    role: 'Buyer',
    status: 'Active',
    isVerified: false,
    adminNote: '',
    reraNumber: '',
    companyName: '',
    gstNumber: '',
    agentVerificationStatus: 'unverified',
    builderVerificationStatus: 'unverified'
  });

  const copyToClipboard = (text, label) => {
    if (!text || text === 'N/A') return;
    navigator.clipboard?.writeText(text);
    showToast(`${label} copied to clipboard!`, 'info');
  };

  const mapApiToUiRole = (apiRole) => {
    switch (apiRole) {
      case 'buyer': return 'Buyer';
      case 'owner': return 'Seller';
      case 'agent': return 'Agent';
      case 'builder': return 'Builder';
      case 'tenant': return 'Tenant';
      default: return apiRole || 'Buyer';
    }
  };

  const mapUiToApiRole = (uiRole) => {
    switch (uiRole) {
      case 'Buyer': return 'buyer';
      case 'Seller': return 'owner';
      case 'Agent': return 'agent';
      case 'Builder': return 'builder';
      case 'Tenant': return 'tenant';
      default: return uiRole ? uiRole.toLowerCase() : 'buyer';
    }
  };

  // --- Fetch Users (always from real API) ---
  const fetchUsers = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await API.get('/admin/users');
      const data = response.data;
      if (data?.status === 'success') {
        const mappedUsers = (data.data.users || []).map(u => ({
          ...u,
          id: u._id,
          role: mapApiToUiRole(u.role),
          status: u.status || 'Active',
          rating: Number(u.rating) || 0,
          reviewsCount: Number(u.reviewsCount || u.reviewCount) || 0,
          date: u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A'
        }));
        setUsers(mappedUsers);
      } else {
        setError(data?.message || 'Failed to fetch users.');
      }
    } catch (err) {
      console.error('Error fetching users:', err);
      setError(err?.response?.data?.message || 'Could not connect to backend. Please ensure the server is running.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    await fetchUsers();
    setIsRefreshing(false);
    showToast('User directory refreshed successfully.', 'info');
  };

  // Fetch Drawer properties & enquiries when drawer opens (always real API)
  useEffect(() => {
    if (!selectedUser) return;

    const fetchDrawerData = async () => {
      setIsDrawerLoading(true);
      try {
        if (userDrawerTab === 'Listings') {
          const response = await API.get(`/admin/properties?owner=${selectedUser.id}`);
          setRealProperties(response.data?.data?.properties || []);
        } else if (userDrawerTab === 'Ratings') {
          const response = await API.get(`/admin/users/${selectedUser.id}/ratings`);
          setRealRatings(response.data?.data || { averageRating: 0, totalReviews: 0, breakdown: {}, reviews: [] });
        } else if (userDrawerTab === 'Enquiries') {
          const response = await API.get(`/admin/users/${selectedUser.id}/enquiries`);
          setRealEnquiries(response.data?.data || { sent: { property: [], developer: [] }, received: { property: [], developer: [] } });
        }
      } catch (err) {
        console.error('Error fetching drawer details:', err);
      } finally {
        setIsDrawerLoading(false);
      }
    };

    fetchDrawerData();
  }, [selectedUser, userDrawerTab]);

  // Verification Helper
  const getVerificationState = (u) => {
    if (u.role === 'Agent') {
      const status = u.agentVerificationStatus || (u.isVerified ? 'approved' : 'unverified');
      return {
        isApproved: status === 'approved',
        isPending: status === 'pending',
        isRejected: status === 'rejected',
        label: status === 'approved' ? 'Verified Agent' : status === 'pending' ? 'Pending Review' : status === 'rejected' ? 'Rejected' : 'Unverified',
        status
      };
    }
    if (u.role === 'Builder') {
      const status = u.builderVerificationStatus || (u.isVerified ? 'approved' : 'unverified');
      return {
        isApproved: status === 'approved',
        isPending: status === 'pending',
        isRejected: status === 'rejected',
        label: status === 'approved' ? 'Verified Builder' : status === 'pending' ? 'Pending Review' : status === 'rejected' ? 'Rejected' : 'Unverified',
        status
      };
    }
    return {
      isApproved: !!u.isVerified,
      isPending: false,
      isRejected: false,
      label: u.isVerified ? 'Verified Profile' : 'Unverified',
      status: u.isVerified ? 'approved' : 'unverified'
    };
  };

  // --- Handlers: Verification Actions (always real API) ---
  const handleVerifyAgent = async (userId, targetStatus, explicitReason = '') => {
    try {
      const response = await API.patch(`/admin/users/${userId}/verify-agent`, {
        agentVerificationStatus: targetStatus,
        agentRejectionReason: explicitReason
      });
      const data = response.data;
      if (data?.status === 'success') {
        showToast(`Agent status updated to ${targetStatus}!`, targetStatus === 'approved' ? 'success' : 'info');
        if (selectedUser && selectedUser.id === userId) {
          setSelectedUser(prev => ({
            ...prev,
            isVerified: targetStatus === 'approved',
            agentVerificationStatus: targetStatus,
            agentRejectionReason: targetStatus === 'rejected' ? explicitReason : undefined
          }));
        }
        await fetchUsers();
      } else {
        showToast(data?.message || 'Failed to update agent verification.', 'error');
      }
    } catch (err) {
      console.error('Error verifying agent:', err);
      showToast(err?.response?.data?.message || 'Network connection error.', 'error');
    }
  };

  const handleVerifyDeveloper = async (userId, targetStatus, explicitReason = '') => {
    try {
      const response = await API.patch(`/admin/users/${userId}/verify-developer`, {
        builderVerificationStatus: targetStatus,
        builderRejectionReason: explicitReason
      });
      const data = response.data;
      if (data?.status === 'success') {
        showToast(`Developer status updated to ${targetStatus}!`, targetStatus === 'approved' ? 'success' : 'info');
        if (selectedUser && selectedUser.id === userId) {
          setSelectedUser(prev => ({
            ...prev,
            isVerified: targetStatus === 'approved',
            builderVerificationStatus: targetStatus,
            builderRejectionReason: targetStatus === 'rejected' ? explicitReason : undefined
          }));
        }
        await fetchUsers();
      } else {
        showToast(data?.message || 'Failed to update developer verification.', 'error');
      }
    } catch (err) {
      console.error('Error verifying developer:', err);
      showToast(err?.response?.data?.message || 'Network connection error.', 'error');
    }
  };

  // Toggle KYC status cleanly (always real API)
  const toggleKycVerification = async (u) => {
    if (u.role === 'Agent') {
      const isApproved = u.agentVerificationStatus === 'approved' || (u.isVerified && u.agentVerificationStatus !== 'rejected');
      const newStatus = isApproved ? 'unverified' : 'approved';
      await handleVerifyAgent(u.id, newStatus);
    } else if (u.role === 'Builder') {
      const isApproved = u.builderVerificationStatus === 'approved' || (u.isVerified && u.builderVerificationStatus !== 'rejected');
      const newStatus = isApproved ? 'unverified' : 'approved';
      await handleVerifyDeveloper(u.id, newStatus);
    } else {
      const newVerified = !u.isVerified;
      try {
        await API.patch(`/admin/users/${u.id}`, { isVerified: newVerified });
        showToast(`KYC status updated to ${newVerified ? 'Verified' : 'Unverified'}!`);
        if (selectedUser && selectedUser.id === u.id) {
          setSelectedUser(prev => ({ ...prev, isVerified: newVerified }));
        }
        await fetchUsers();
      } catch (err) {
        console.error('Error toggling KYC verification:', err);
        showToast(err?.response?.data?.message || 'Failed to update verification status.', 'error');
      }
    }
  };

  // Toggle Single User Status (Active <-> Blocked) - always real API
  const toggleUserStatus = async (id) => {
    const userToToggle = users.find(u => u.id === id);
    if (!userToToggle) return;
    const newStatus = userToToggle.status === 'Active' ? 'Blocked' : 'Active';
    try {
      const response = await API.patch(`/admin/users/${id}`, { status: newStatus });
      const data = response.data;
      if (data?.status === 'success') {
        showToast(`Account status updated to ${newStatus}`);
        if (selectedUser && selectedUser.id === id) {
          setSelectedUser({ ...selectedUser, status: newStatus });
        }
        await fetchUsers();
      } else {
        showToast(data?.message || 'Failed to toggle account status.', 'error');
      }
    } catch (err) {
      console.error('Error toggling status:', err);
      showToast(err?.response?.data?.message || 'Network connection error.', 'error');
    }
  };

  // Sorting Handler
  const handleSort = (field) => {
    const isAsc = sortField === field && sortOrder === 'asc';
    const nextOrder = isAsc ? 'desc' : 'asc';
    setSortOrder(nextOrder);
    setSortField(field);

    const sortedUsers = [...users].sort((a, b) => {
      const aVal = a[field] ?? '';
      const bVal = b[field] ?? '';
      if (typeof aVal === 'string') {
        return nextOrder === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      } else {
        return nextOrder === 'asc' ? aVal - bVal : bVal - aVal;
      }
    });
    setUsers(sortedUsers);
  };

  // Add User Handler (always real API)
  const handleAddUserSubmit = async (e) => {
    e.preventDefault();
    if (!newUser.name?.trim() || !newUser.phone?.trim()) {
      showToast('Please complete Name and Phone fields.', 'error');
      return;
    }
    try {
      const response = await API.post('/admin/users', {
        name: newUser.name,
        email: newUser.email,
        phone: newUser.phone,
        role: mapUiToApiRole(newUser.role),
        status: newUser.status,
        isVerified: newUser.isVerified,
        adminNote: newUser.adminNote,
      });
      const data = response.data;
      if (data?.status === 'success') {
        setIsAddUserModalOpen(false);
        showToast(`User profile created successfully!`, 'success');
        setNewUser({ name: '', email: '', phone: '', role: 'Buyer', status: 'Active', isVerified: false, adminNote: '' });
        await fetchUsers();
      } else {
        showToast(data?.message || 'Failed to create user profile.', 'error');
      }
    } catch (err) {
      console.error('Error creating user:', err);
      showToast(err?.response?.data?.message || 'Network connection error.', 'error');
    }
  };

  // Edit User Handler
  const openEditUserModal = (user) => {
    const isApproved = user.isVerified || user.agentVerificationStatus === 'approved' || user.builderVerificationStatus === 'approved';
    setEditUserData({
      id: user.id,
      name: user.name || '',
      email: user.email || '',
      phone: user.phone || '',
      role: user.role || 'Buyer',
      status: user.status || 'Active',
      isVerified: isApproved,
      adminNote: user.adminNote || '',
      reraNumber: user.reraNumber || '',
      companyName: user.companyName || '',
      gstNumber: user.gstNumber || '',
      agentVerificationStatus: user.agentVerificationStatus || (isApproved ? 'approved' : 'unverified'),
      builderVerificationStatus: user.builderVerificationStatus || (isApproved ? 'approved' : 'unverified')
    });
    setIsEditUserModalOpen(true);
  };

  const handleEditUserSubmit = async (e) => {
    e.preventDefault();
    if (!editUserData.name?.trim()) {
      showToast('Please fill in the Name field.', 'error');
      return;
    }
    try {
      const response = await API.patch(`/admin/users/${editUserData.id}`, {
        name: editUserData.name,
        email: editUserData.email,
        phone: editUserData.phone,
        role: mapUiToApiRole(editUserData.role),
        status: editUserData.status,
        isVerified: editUserData.isVerified,
        adminNote: editUserData.adminNote,
        reraNumber: editUserData.reraNumber,
        companyName: editUserData.companyName,
        gstNumber: editUserData.gstNumber,
        agentVerificationStatus: editUserData.role === 'Agent' ? editUserData.agentVerificationStatus : undefined,
        builderVerificationStatus: editUserData.role === 'Builder' ? editUserData.builderVerificationStatus : undefined
      });
      const data = response.data;
      if (data?.status === 'success') {
        setIsEditUserModalOpen(false);
        showToast('User details updated successfully!', 'success');
        if (selectedUser && selectedUser.id === editUserData.id) {
          setSelectedUser(prev => ({ ...prev, ...editUserData }));
        }
        await fetchUsers();
      } else {
        showToast(data?.message || 'Failed to update user.', 'error');
      }
    } catch (err) {
      console.error('Error updating user:', err);
      showToast(err?.response?.data?.message || 'Network connection error.', 'error');
    }
  };

  // Delete User - always real API
  const confirmDeleteExecution = async () => {
    if (!userToDelete) return;
    setIsDeleting(true);
    try {
      await API.delete(`/admin/users/${userToDelete.id}`);
      if (selectedUser?.id === userToDelete.id) setSelectedUser(null);
      showToast(`User profile deleted permanently.`, 'success');
      await fetchUsers();
      setShowDeleteModal(false);
      setUserToDelete(null);
    } catch (err) {
      console.error('Error deleting user:', err);
      showToast(err?.response?.data?.message || 'Network connection error.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  // Rejection Submission
  const confirmRejectionSubmit = async () => {
    if (!rejectingUser) return;
    setIsSubmittingReject(true);
    try {
      if (rejectingUser.role === 'Agent') {
        await handleVerifyAgent(rejectingUser.id, 'rejected', rejectReason);
      } else {
        await handleVerifyDeveloper(rejectingUser.id, 'rejected', rejectReason);
      }
      setShowRejectModal(false);
      setRejectingUser(null);
    } finally {
      setIsSubmittingReject(false);
    }
  };

  // Filtering Logic
  const filteredUsers = useMemo(() => {
    return users.filter(u => {
      const name = (u.name || '').toLowerCase();
      const email = (u.email || '').toLowerCase();
      const id = (u.id || u._id || '').toLowerCase();
      const phone = (u.phone || '').toLowerCase();
      const query = searchQuery.toLowerCase().trim();

      const matchesSearch = !query || name.includes(query) || email.includes(query) || id.includes(query) || phone.includes(query);
      const matchesRole = selectedRole === 'All' || u.role === selectedRole;

      let matchesStatus = true;
      if (statusFilter === 'Active') matchesStatus = u.status === 'Active';
      else if (statusFilter === 'Blocked') matchesStatus = u.status === 'Blocked';
      else if (statusFilter === 'Unverified') {
        const v = getVerificationState(u);
        matchesStatus = !v.isApproved;
      }

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [users, searchQuery, selectedRole, statusFilter]);

  // Pagination
  const totalPages = Math.ceil(filteredUsers.length / itemsPerPage) || 1;
  const paginatedUsers = useMemo(() => {
    return filteredUsers.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
  }, [filteredUsers, currentPage, itemsPerPage]);

  // Statistics
  const activeCount = useMemo(() => users.filter(u => u.status === 'Active').length, [users]);
  const verifiedCount = useMemo(() => users.filter(u => u.isVerified || u.agentVerificationStatus === 'approved' || u.builderVerificationStatus === 'approved').length, [users]);
  const suspendedCount = useMemo(() => users.filter(u => u.status === 'Blocked').length, [users]);

  const roleCounts = useMemo(() => ({
    All: users.length,
    Buyer: users.filter(u => u.role === 'Buyer').length,
    Seller: users.filter(u => u.role === 'Seller').length,
    Tenant: users.filter(u => u.role === 'Tenant').length,
    Agent: users.filter(u => u.role === 'Agent').length,
    Builder: users.filter(u => u.role === 'Builder').length,
  }), [users]);

  return (
    <div className="admin-data-page space-y-3.5 pb-8 relative text-[var(--text-primary)]">

      {/* ─── 01. UNIFIED TOP CONTROL STRIP (Editorial, Clean, Minimal) ─── */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl px-4 py-2.5 shadow-2xs flex flex-col md:flex-row items-start md:items-center justify-between gap-3">

        {/* Left: Section Identity */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-brand animate-pulse" />
            <h1 className="text-xs sm:text-[13px] font-bold tracking-tight text-[var(--text-primary)]">
              User Directory & Accounts
            </h1>
          </div>

          <span className="text-[var(--border)] hidden sm:inline">|</span>

          {/* Directory Count Tag */}
          <span className="text-[11px] font-medium text-[var(--text-muted)] hidden sm:inline">
            {users.length} registered profiles
          </span>
        </div>

        {/* Right: Quick Status Filter Pills & Actions */}
        <div className="flex items-center gap-1.5 flex-wrap w-full md:w-auto justify-end text-[11px]">

          <button
            type="button"
            onClick={() => { setStatusFilter('All'); setCurrentPage(1); }}
            className={`px-2.5 py-1 rounded-lg transition-all flex items-center gap-1.5 border cursor-pointer ${
              statusFilter === 'All'
                ? 'bg-[var(--text-primary)] text-[var(--bg-surface)] border-[var(--text-primary)] font-semibold shadow-2xs'
                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border)] hover:bg-[var(--bg-muted)]'
            }`}
          >
            <span>All ({users.length})</span>
          </button>

          <button
            type="button"
            onClick={() => { setStatusFilter('Active'); setCurrentPage(1); }}
            className={`px-2.5 py-1 rounded-lg transition-all flex items-center gap-1.5 border cursor-pointer ${
              statusFilter === 'Active'
                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 font-semibold shadow-2xs'
                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border)] hover:bg-[var(--bg-muted)]'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>Active</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/15 font-bold">
              {activeCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => { setStatusFilter('Unverified'); setCurrentPage(1); }}
            className={`px-2.5 py-1 rounded-lg transition-all flex items-center gap-1.5 border cursor-pointer ${
              statusFilter === 'Unverified'
                ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 font-semibold shadow-2xs'
                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border)] hover:bg-[var(--bg-muted)]'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            <span>Unverified</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-500/15 font-bold">
              {users.length - verifiedCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => { setStatusFilter('Blocked'); setCurrentPage(1); }}
            className={`px-2.5 py-1 rounded-lg transition-all flex items-center gap-1.5 border cursor-pointer ${
              statusFilter === 'Blocked'
                ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30 font-semibold shadow-2xs'
                : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border)] hover:bg-[var(--bg-muted)]'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            <span>Suspended</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded bg-rose-500/15 font-bold">
              {suspendedCount}
            </span>
          </button>

          {/* Sync Button */}
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isLoading || isRefreshing}
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] border border-[var(--border)] transition-colors cursor-pointer ml-1"
            title="Refresh database records"
          >
            <RefreshCw size={12} className={isLoading || isRefreshing ? 'animate-spin text-brand' : ''} />
          </button>

          {/* Add User Primary Action */}
          <button
            type="button"
            onClick={() => setIsAddUserModalOpen(true)}
            className="py-1 px-3 bg-brand hover:bg-brand-dark text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer active:scale-98 ml-1"
          >
            <Plus size={13} />
            <span>Add User</span>
          </button>

        </div>
      </div>

      {/* ─── 02. STANDARDIZED TOP-ACCENT KPI CARDS ─── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            key: 'total',
            title: 'Total Users',
            value: users.length,
            subtitle: 'Platform accounts',
            tag: 'Accounts',
            tagClass: 'text-brand bg-brand/10',
            icon: Users,
            accent: 'border-brand/40 hover:border-brand',
            iconColor: 'text-brand bg-brand/10'
          },
          {
            key: 'active',
            title: 'Active Accounts',
            value: activeCount,
            subtitle: 'Live user activity',
            tag: `${users.length > 0 ? Math.round((activeCount / users.length) * 100) : 0}% Active`,
            tagClass: 'text-brand bg-brand/10',
            icon: UserCheck,
            accent: 'border-brand/40 hover:border-brand',
            iconColor: 'text-brand bg-brand/10'
          },
          {
            key: 'verified',
            title: 'Verified Profiles',
            value: verifiedCount,
            subtitle: 'KYC passed profiles',
            tag: 'KYC Passed',
            tagClass: 'text-brand bg-brand/10',
            icon: ShieldCheck,
            accent: 'border-brand/40 hover:border-brand',
            iconColor: 'text-brand bg-brand/10'
          },
          {
            key: 'suspended',
            title: 'Suspended',
            value: suspendedCount,
            subtitle: 'Restricted access',
            tag: suspendedCount > 0 ? `${suspendedCount} Blocked` : 'Zero Flags',
            tagClass: 'text-brand bg-brand/10',
            icon: UserX,
            accent: 'border-brand/40 hover:border-brand',
            iconColor: 'text-brand bg-brand/10'
          }
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.key}
              className={`group bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl p-3.5 shadow-2xs hover:shadow-xs hover:-translate-y-0.5 transition-all duration-200 relative overflow-hidden flex flex-col justify-between border-t-2 ${card.accent}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] block">
                    {card.title}
                  </span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
                      {card.value}
                    </span>
                  </div>
                </div>

                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-110 ${card.iconColor}`}>
                  <Icon size={16} strokeWidth={2} />
                </div>
              </div>

              <div className="data-mobile-footer mt-2.5 pt-2 border-t border-[var(--border)] flex items-center justify-between text-[11px]">
                <span className="text-[var(--text-muted)] truncate">{card.subtitle}</span>
                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${card.tagClass}`}>
                  {card.tag}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* ─── 03. MAIN DIRECTORY WORKBENCH CONTAINER ─── */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl shadow-2xs overflow-hidden flex flex-col">

        {/* Controls Header: Search & Role Tabs */}
        <div className="p-3 border-b border-[var(--border)] flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-[var(--bg-surface)]">

          {/* Search bar */}
          <div className="relative max-w-sm w-full">
            <Search className="absolute top-1/2 -translate-y-1/2 left-3 text-[var(--text-muted)]" size={13} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
              placeholder="Search user by name, email, or phone..."
              className="w-full pl-8.5 pr-8 py-1.5 border border-[var(--border)] bg-[var(--bg-muted)]/50 focus:bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder-[var(--text-muted)] rounded-lg text-xs outline-none focus:border-brand focus:ring-1 focus:ring-brand/20 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] p-0.5 cursor-pointer"
                title="Clear search"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Role Segmented Pills */}
          <div className="inline-flex items-center gap-1 bg-[var(--bg-muted)]/70 p-0.5 rounded-lg border border-[var(--border)] text-[11px] self-start md:self-auto overflow-x-auto max-w-full">
            {['All', 'Buyer', 'Seller', 'Tenant', 'Agent', 'Builder'].map((role) => {
              const count = roleCounts[role] || 0;
              const isActive = selectedRole === role;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => {
                    setSelectedRole(role);
                    setCurrentPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-md font-medium transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                    isActive
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xs font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span>{role}</span>
                  <span className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${
                    isActive ? 'bg-brand/10 text-brand' : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

        </div>

        {/* Directory Content Area */}
        {isLoading ? (
          <AdminLoader
            text="Loading user directory..."
            subtext="Syncing user profiles, accounts, and verification statuses"
            minHeight="min-h-[260px]"
          />
        ) : filteredUsers.length === 0 ? (
          <div className="py-20 text-center space-y-3 px-4">
            <div className="w-10 h-10 rounded-full bg-[var(--bg-muted)] flex items-center justify-center text-[var(--text-muted)] mx-auto">
              <UserMinus size={18} />
            </div>
            <div className="space-y-1">
              <h4 className="text-xs font-bold text-[var(--text-primary)]">No matching user records</h4>
              <p className="text-[11px] text-[var(--text-muted)]">No users found matching your active filter criteria.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedRole('All');
                setStatusFilter('All');
              }}
              className="px-3 py-1 bg-[var(--bg-muted)] hover:bg-[var(--bg-hover)] text-brand border border-brand/30 rounded-lg text-xs font-medium transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <>
            {/* Native table on both phone and desktop. */}
            <div className="data-mobile-sort px-3 pb-2">
              <label className="flex min-w-0 flex-1 items-center gap-2 text-xs font-semibold text-[var(--text-muted)]">
                Sort by
                <select value={sortField} onChange={(e) => handleSort(e.target.value)} className="min-h-10 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-2 text-xs text-[var(--text-primary)]">
                  <option value="createdAt">Date joined</option>
                  <option value="name">Name</option>
                  <option value="email">Email</option>
                  <option value="role">Role</option>
                  <option value="listings">Listings</option>
                </select>
              </label>
              <button type="button" onClick={() => handleSort(sortField)} className="min-h-10 rounded-lg border border-[var(--border)] px-2.5 text-xs font-semibold">
                {sortOrder === 'asc' ? 'Ascending' : 'Descending'}
              </button>
            </div>
            {compactUserView && (
            <div className="user-account-view-switch" aria-label="User table view" role="group">
              <span>Table view</span>
              <div>
                <button type="button" aria-pressed={!showUserColumns} onClick={() => setShowUserColumns(false)}>Compact</button>
                <button type="button" aria-pressed={showUserColumns} onClick={() => setShowUserColumns(true)}>All columns</button>
              </div>
            </div>
            )}
            {compactUserView && !showUserColumns && (
              <table className="user-compact-table" aria-label="User Accounts compact table">
                <colgroup><col /><col /><col /></colgroup>
                <thead><tr><th scope="col">User</th><th scope="col">Account</th><th scope="col">Details</th></tr></thead>
                <tbody>
                  {paginatedUsers.map((u) => {
                    const open = expandedUserId === u.id;
                    const verification = getVerificationState(u);
                    const kyc = verification.isApproved ? 'Verified' : verification.isPending ? 'Pending' : verification.isRejected ? 'Rejected' : 'Unverified';
                    const status = u.status || 'Offline';
                    return (
                      <React.Fragment key={u.id}>
                        <tr className="user-compact-row">
                          <th scope="row">
                            <div className="user-compact-identity">
                              <span aria-hidden="true">{(u.name || 'U').charAt(0).toUpperCase()}</span>
                              <div><strong>{u.name || 'Unnamed account'}</strong><small>{u.companyName || `ID: ${u.id?.slice(-6) || '—'}`}</small></div>
                            </div>
                          </th>
                          <td>
                            <div className="user-compact-account">
                              <strong>{u.role}</strong>
                              <small className={status === 'Active' ? 'is-active' : ''}>{status}</small>
                            </div>
                          </td>
                          <td>
                            <button type="button" className="user-compact-expand" aria-label={`${open ? 'Hide' : 'Show'} details for ${u.name || 'user'}`}
                              aria-expanded={open} aria-controls={open ? `user-compact-details-${u.id}` : undefined}
                              onClick={() => setExpandedUserId(open ? null : u.id)}>
                              <ChevronDown size={17} aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                        {open && (
                          <tr className="user-compact-detail-row" id={`user-compact-details-${u.id}`}>
                            <td colSpan={3}>
                              <dl>
                                <div><dt>Email</dt><dd>{u.email ? <button type="button" onClick={() => copyToClipboard(u.email, 'Email')}>{u.email}</button> : '—'}</dd></div>
                                <div><dt>Phone</dt><dd>{u.phone ? <button type="button" onClick={() => copyToClipboard(u.phone, 'Phone')}>{u.phone}</button> : '—'}</dd></div>
                                <div><dt>KYC</dt><dd>{kyc}</dd></div>
                                <div><dt>Listings</dt><dd>{u.listings || 0}</dd></div>
                                <div><dt>Rating</dt><dd>{u.rating > 0 ? Number(u.rating).toFixed(1) : '—'}</dd></div>
                              </dl>
                              <div className="user-compact-actions">
                                <button type="button" onClick={() => { setSelectedUser(u); setUserDrawerTab(u.role === 'Agent' || u.role === 'Builder' ? 'Documents' : 'Overview'); }}><Eye size={14} /> View profile</button>
                                <button type="button" onClick={() => openEditUserModal(u)}><Edit3 size={14} /> Edit</button>
                                <button type="button" onClick={() => toggleKycVerification(u)}><ShieldCheck size={14} /> {verification.isApproved ? 'Mark unverified' : 'Verify profile'}</button>
                                <button type="button" onClick={() => toggleUserStatus(u.id)}>{status === 'Active' ? <Lock size={14} /> : <Unlock size={14} />} {status === 'Active' ? 'Suspend' : 'Activate'}</button>
                                <button type="button" className="user-compact-danger" onClick={() => { setUserToDelete(u); setShowDeleteModal(true); }}><Trash2 size={14} /> Delete</button>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            )}
            {compactUserView && showUserColumns && (
            <div className="user-accounts-table-tools" id="user-table-help">
              <span>Swipe sideways for more columns</span>
              <button type="button" className="inline-flex items-center gap-1 font-semibold"
                onClick={() => {
                  const region = userTableScrollRef.current;
                  if (region) region.scrollLeft = region.scrollWidth - region.clientWidth;
                }}>
                Jump to actions <ChevronRight size={14} aria-hidden="true" />
              </button>
            </div>
            )}
            {(!compactUserView || showUserColumns) && (
            <div ref={userTableScrollRef} className="user-accounts-scroll admin-scroll-x w-full min-w-0 overflow-x-auto custom-scrollbar" role="region" aria-label="User Accounts table" aria-describedby={showUserColumns ? "user-table-help" : undefined} tabIndex={0}>
              <table role="table" className="user-accounts-table w-full text-left border-collapse table-fixed min-w-[980px]">
                <colgroup>
                  <col className="w-[22%]" />
                  <col className="w-[21%]" />
                  <col className="w-[20%]" />
                  <col className="w-[12%]" />
                  <col className="w-[11%]" />
                  <col className="w-[14%]" />
                </colgroup>
                <thead role="rowgroup">
                  <tr role="row" className="bg-[var(--bg-muted)]/40 border-b border-[var(--border)] text-[var(--text-muted)] text-[9.5px] font-semibold uppercase tracking-wider select-none">
                    <th role="columnheader" scope="col" className="py-2 px-3 cursor-pointer hover:text-[var(--text-primary)] transition-colors" onClick={() => handleSort('name')}>
                      User Profile
                    </th>
                    <th role="columnheader" scope="col" className="py-2 px-3 cursor-pointer hover:text-[var(--text-primary)] transition-colors" onClick={() => handleSort('email')}>
                      Contact Details
                    </th>
                    <th role="columnheader" scope="col" className="py-2 px-3 cursor-pointer hover:text-[var(--text-primary)] transition-colors" onClick={() => handleSort('role')}>
                      Role & KYC
                    </th>
                    <th role="columnheader" scope="col" className="py-2 px-3 text-center cursor-pointer hover:text-[var(--text-primary)] transition-colors" onClick={() => handleSort('listings')}>
                      Listings & Rating
                    </th>
                    <th role="columnheader" scope="col" className="py-2 px-3">
                      Status
                    </th>
                    <th role="columnheader" scope="col" className="py-2 pl-2 pr-3.5 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody role="rowgroup" className="divide-y divide-[var(--border)]/70 text-xs">
                  {paginatedUsers.map((u) => {
                    const vState = getVerificationState(u);

                    return (
                      <tr role="row"
                        key={u.id} 
                        className="transition-colors duration-150 align-middle hover:bg-[var(--bg-muted)]/30"
                      >
                        {/* 1. User Profile (Avatar + Name & Company) */}
                        <td role="cell" data-mobile-label="User profile" data-mobile-lead="" className="py-1.5 px-3 align-middle overflow-hidden"><div className="adaptive-data-value">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-7 h-7 rounded-full bg-brand/10 text-brand font-bold text-[10.5px] flex items-center justify-center shrink-0 border border-brand/20">
                              {(u.name || 'U').charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <span className="font-semibold text-xs text-[var(--text-primary)] truncate block leading-tight">
                                {u.name}
                              </span>
                              {u.companyName ? (
                                <span className="text-[9.5px] text-[var(--text-muted)] font-normal truncate block leading-tight mt-0.5">
                                  {u.companyName}
                                </span>
                              ) : (
                                <span className="text-[9.5px] text-[var(--text-muted)] font-normal truncate block leading-tight mt-0.5">
                                  ID: {u.id?.slice(-6) || '—'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div></td>

                        {/* 2. Contact Details (Email + Phone Stacked) */}
                        <td role="cell" data-mobile-label="Email and phone" className="py-1.5 px-3 align-middle overflow-hidden"><div className="adaptive-data-value">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-[var(--text-primary)] text-xs truncate">
                              <Mail size={11} className="text-[var(--text-muted)] shrink-0" />
                              <span 
                                onClick={() => copyToClipboard(u.email, 'Email')}
                                className="truncate hover:text-brand cursor-pointer transition-colors"
                                title="Click to copy email"
                              >
                                {u.email}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[var(--text-secondary)] font-mono text-[10.5px] mt-0.5 truncate">
                              <Phone size={10} className="text-[var(--text-muted)] shrink-0" />
                              <span 
                                onClick={() => copyToClipboard(u.phone, 'Phone')}
                                className="hover:text-brand cursor-pointer transition-colors whitespace-nowrap"
                                title="Click to copy phone"
                              >
                                {u.phone}
                              </span>
                            </div>
                          </div>
                        </div></td>

                        {/* 3. Role & KYC Status (Role Badge + KYC Badge & Toggle Stacked) */}
                        <td role="cell" data-mobile-label="Role" className="py-1.5 px-3 align-middle overflow-hidden"><div className="adaptive-data-value">
                          <div className="flex items-center gap-2">
                            <Badge
                              color={
                                u.role === 'Builder' ? 'purple' :
                                u.role === 'Agent' ? 'sky' :
                                u.role === 'Seller' ? 'emerald' :
                                'slate'
                              }
                              variant="pastel"
                              size="xs"
                            >
                              {u.role}
                            </Badge>

                            {vState.isApproved ? (
                              <Badge color="emerald" variant="pastel" size="xs" icon={<Check size={10} strokeWidth={2.8} className="shrink-0" />}>
                                Verified
                              </Badge>
                            ) : vState.isPending ? (
                              <Badge color="amber" variant="pastel" size="xs" dot pulse icon={<Clock size={10} className="shrink-0" />}>
                                Pending
                              </Badge>
                            ) : vState.isRejected ? (
                              <Badge color="red" variant="pastel" size="xs" icon={<X size={10} strokeWidth={2.8} className="shrink-0" />}>
                                Rejected
                              </Badge>
                            ) : (
                              <Badge color="slate" variant="pastel" size="xs">
                                Unverified
                              </Badge>
                            )}

                            {/* Sliding KYC Toggle */}
                            <button
                              type="button"
                              onClick={() => toggleKycVerification(u)}
                              className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full p-0.5 transition-colors duration-200 ease-in-out shadow-xs select-none ${
                                vState.isApproved 
                                  ? 'bg-[#52c99b] dark:bg-[#1a4a38]' 
                                  : 'bg-[#fca5a5] dark:bg-[#521722]'
                              }`}
                              title={vState.isApproved ? 'Verified: Click to mark unverified' : 'Unverified: Click to verify profile'}
                            >
                              <span
                                className={`pointer-events-none flex items-center justify-center h-3 w-3 transform rounded-full bg-white shadow-xs transition duration-200 ease-in-out ${
                                  vState.isApproved ? 'translate-x-3 text-[#064e3b]' : 'translate-x-0 text-[#701a2b]'
                                }`}
                              >
                                {vState.isApproved ? (
                                  <Check size={7} strokeWidth={3} />
                                ) : (
                                  <X size={7} strokeWidth={3} />
                                )}
                              </span>
                            </button>
                          </div>
                        </div></td>

                        {/* 4. Listings & Rating Stacked */}
                        <td role="cell" data-mobile-label="Listings" className="py-1.5 px-3 text-center align-middle whitespace-nowrap overflow-hidden"><div className="adaptive-data-value">
                          <div className="flex items-center justify-center gap-2">
                            {u.listings ? (
                              <span className="px-1.5 py-0.2 bg-[var(--bg-muted)] rounded text-[10px] font-semibold text-[var(--text-primary)]">
                                {u.listings} listings
                              </span>
                            ) : (
                              <span className="text-[var(--text-muted)] text-[10px]">0 listings</span>
                            )}
                            {u.rating > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[9.5px] font-bold text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 px-1 py-0.2 rounded">
                                <Star size={9} className="fill-amber-400 text-amber-400" />
                                <span>{Number(u.rating).toFixed(1)}</span>
                              </span>
                            )}
                          </div>
                        </div></td>

                        {/* 5. Account Status */}
                        <td role="cell" data-mobile-label="Status" className="py-1.5 px-3 align-middle whitespace-nowrap overflow-hidden"><div className="adaptive-data-value">
                          {u.status === 'Active' ? (
                            <Badge.Active size="xs" />
                          ) : (
                            <Badge.Offline size="xs">
                              {u.status || 'Offline'}
                            </Badge.Offline>
                          )}
                        </div></td>

                        {/* 6. Actions Group (Icon-Only Minimalist Buttons) */}
                        <td role="cell" data-mobile-label="Actions" data-mobile-actions="" className="py-1.5 pl-2 pr-3.5 text-right align-middle whitespace-nowrap"><div className="adaptive-data-value">
                          <div className="inline-flex items-center justify-end gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedUser(u);
                                setUserDrawerTab(u.role === 'Agent' || u.role === 'Builder' ? 'Documents' : 'Overview');
                              }}
                              className="w-6 h-6 rounded-md flex items-center justify-center bg-[var(--bg-muted)]/70 hover:bg-brand hover:text-white text-[var(--text-secondary)] border border-[var(--border)] transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95"
                              title="Inspect profile"
                            >
                              <Eye size={12} />
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditUserModal(u)}
                              className="w-6 h-6 rounded-md flex items-center justify-center bg-[var(--bg-muted)]/70 hover:bg-brand hover:text-white text-[var(--text-secondary)] border border-[var(--border)] transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95"
                              title="Edit user details"
                            >
                              <Edit3 size={11} />
                            </button>

                            <button
                              type="button"
                              onClick={() => toggleUserStatus(u.id)}
                              className={`w-6 h-6 rounded-md flex items-center justify-center border transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95 ${
                                u.status === 'Active'
                                  ? 'text-[var(--text-muted)] hover:text-rose-600 hover:bg-rose-500/10 border-[var(--border)]'
                                  : 'text-emerald-600 bg-emerald-500/10 border-emerald-500/20 hover:bg-emerald-500 hover:text-white'
                              }`}
                              title={u.status === 'Active' ? 'Suspend account' : 'Activate account'}
                            >
                              {u.status === 'Active' ? <Lock size={11} /> : <Unlock size={11} />}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setUserToDelete(u);
                                setShowDeleteModal(true);
                              }}
                              className="w-6 h-6 rounded-md flex items-center justify-center text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500 hover:text-white border border-rose-500/20 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95"
                              title="Delete user"
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                        </div></td>

                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            )}
                      </>
        )}

        {/* Directory Footer & Pagination */}
        {filteredUsers.length > 0 && (
          <div className="p-3 border-t border-[var(--border)] flex flex-col sm:flex-row justify-between items-center gap-3 bg-[var(--bg-surface)] text-xs">
            <span className="text-[var(--text-muted)] font-medium text-[11px]">
              Showing {(currentPage - 1) * itemsPerPage + 1}-{Math.min(currentPage * itemsPerPage, filteredUsers.length)} of {filteredUsers.length} profiles
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 border border-[var(--border)] rounded-lg hover:bg-[var(--bg-muted)] text-[var(--text-secondary)] disabled:opacity-40 cursor-pointer transition-colors"
                title="Previous page"
              >
                <ChevronLeft size={13} />
              </button>

              <span className="px-2.5 py-1 bg-[var(--bg-muted)]/60 border border-[var(--border)] rounded-lg text-[11px] font-semibold text-[var(--text-primary)]">
                Page {currentPage} of {totalPages}
              </span>

              <button
                type="button"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 border border-[var(--border)] rounded-lg hover:bg-[var(--bg-muted)] text-[var(--text-secondary)] disabled:opacity-40 cursor-pointer transition-colors"
                title="Next page"
              >
                <ChevronRight size={13} />
              </button>
            </div>
          </div>
        )}

      </div>

      {/* ─── 04. DETAILED USER PROFILE INSPECTOR MODAL ─── */}
      {selectedUser && (() => {
        const vState = getVerificationState(selectedUser);
        const isAgentOrBuilder = selectedUser.role === 'Agent' || selectedUser.role === 'Builder';
        const drawerTabs = isAgentOrBuilder 
          ? ['Overview', 'Ratings', 'Listings', 'Documents', 'Enquiries']
          : ['Overview', 'Ratings', 'Listings', 'Enquiries'];

        return (
          <div 
            onClick={(e) => { if (e.target === e.currentTarget) setSelectedUser(null); }}
            className="data-mobile-sheet fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150"
          >
            <div className="bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-2xl max-w-lg w-full shadow-2xl border border-[var(--border)] p-5 space-y-4 relative max-h-[90vh] overflow-y-auto">

              {/* Close Button */}
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="absolute top-4 right-4 p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
                title="Close"
              >
                <X size={15} />
              </button>

              {/* Profile Header */}
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-brand/10 text-brand font-bold text-base flex items-center justify-center shrink-0 border border-brand/20">
                  {(selectedUser.name || 'U').charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-[var(--text-primary)] truncate">{selectedUser.name}</h3>
                    <span className="text-[9.5px] font-bold px-1.5 py-0.2 rounded uppercase bg-brand/10 text-brand">
                      {selectedUser.role}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] truncate">{selectedUser.email}</p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    <span className="text-[10px] font-mono text-[var(--text-secondary)] bg-[var(--bg-muted)] border border-[var(--border)] px-2 py-0.5 rounded inline-flex items-center gap-1">
                      <span className="text-[var(--text-muted)]">User ID:</span>
                      <span className="font-semibold text-brand">#{selectedUser.id}</span>
                    </span>
                    {selectedUser.rating > 0 ? (
                      <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded inline-flex items-center gap-1">
                        <Star size={10} className="fill-amber-400 text-amber-400" />
                        <span>{Number(selectedUser.rating).toFixed(1)}</span>
                        <span className="text-[9px] font-normal text-[var(--text-muted)]">({selectedUser.reviewsCount || selectedUser.reviewCount || 0} reviews)</span>
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium text-[var(--text-muted)] bg-[var(--bg-muted)] border border-[var(--border)] px-2 py-0.5 rounded inline-flex items-center gap-1">
                        <Star size={10} className="text-gray-400" />
                        <span>No ratings yet</span>
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => copyToClipboard(selectedUser.id, 'User ID')}
                      className="text-[var(--text-muted)] hover:text-brand p-1 rounded hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
                      title="Copy User ID"
                    >
                      <Copy size={11} />
                    </button>
                  </div>
                </div>
              </div>

              {/* KYC Status Strip */}
              <div className="p-3 bg-[var(--bg-muted)]/50 border border-[var(--border)] rounded-xl flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck size={16} className={vState.isApproved ? 'text-emerald-500' : 'text-[var(--text-muted)]'} />
                  <div>
                    <span className="text-[9px] font-semibold uppercase tracking-wider text-[var(--text-muted)] block">Verification</span>
                    <span className={`text-xs font-semibold ${vState.isApproved ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--text-muted)]'}`}>
                      {vState.label}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {isAgentOrBuilder && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => selectedUser.role === 'Agent' ? handleVerifyAgent(selectedUser.id, 'approved') : handleVerifyDeveloper(selectedUser.id, 'approved')}
                        className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                          vState.isApproved ? 'bg-emerald-500/10 text-emerald-600' : 'bg-emerald-600 text-white hover:bg-emerald-700'
                        }`}
                      >
                        {vState.isApproved ? 'Approved ✓' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectingUser(selectedUser);
                          setShowRejectModal(true);
                        }}
                        className="px-2 py-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 rounded-md text-[11px] font-semibold transition-all cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => toggleKycVerification(selectedUser)}
                    className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full p-0.5 transition-colors duration-200 ease-in-out shadow-xs select-none ${
                      vState.isApproved 
                        ? 'bg-[#52c99b] dark:bg-[#1a4a38]' 
                        : 'bg-[#fca5a5] dark:bg-[#521722]'
                    }`}
                    title={vState.isApproved ? 'Verified: Click to mark unverified' : 'Unverified: Click to verify profile'}
                  >
                    <span className={`pointer-events-none flex items-center justify-center h-4 w-4 rounded-full bg-white shadow-xs transition-transform duration-200 ease-in-out ${
                      vState.isApproved ? 'translate-x-4 text-[#064e3b]' : 'translate-x-0 text-[#701a2b]'
                    }`}>
                      {vState.isApproved ? (
                        <Check size={9} strokeWidth={3} />
                      ) : (
                        <X size={9} strokeWidth={3} />
                      )}
                    </span>
                  </button>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex border-b border-[var(--border)] text-xs gap-4 font-semibold">
                {drawerTabs.map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setUserDrawerTab(tab)}
                    className={`pb-2 transition-all cursor-pointer relative ${
                      userDrawerTab === tab ? 'text-brand font-bold' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span>{tab}</span>
                    {userDrawerTab === tab && (
                      <span className="absolute bottom-0 left-0 w-full h-0.5 bg-brand rounded-t-full" />
                    )}
                  </button>
                ))}
              </div>

              {/* Tab Contents */}
              {isDrawerLoading ? (
                <AdminLoader
                  size="sm"
                  text="Loading user details..."
                  minHeight="min-h-[160px]"
                />
              ) : (
                <div className="space-y-3">
                  {userDrawerTab === 'Overview' && (
                    <div className="space-y-2 p-3 bg-[var(--bg-muted)]/30 border border-[var(--border)] rounded-xl text-xs">
                      <div className="flex justify-between py-1 border-b border-[var(--border)]/40">
                        <span className="text-[var(--text-muted)]">User ID</span>
                        <span className="font-mono text-brand font-semibold">{selectedUser.id}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-[var(--border)]/40">
                        <span className="text-[var(--text-muted)]">Registration Date</span>
                        <span className="font-semibold text-[var(--text-primary)]">{selectedUser.date}</span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-[var(--border)]/40">
                        <span className="text-[var(--text-muted)]">Phone</span>
                        <span className="font-semibold text-[var(--text-primary)]">{selectedUser.phone}</span>
                      </div>
                      {selectedUser.reraNumber && (
                        <div className="flex justify-between py-1 border-b border-[var(--border)]/40">
                          <span className="text-[var(--text-muted)]">RERA Number</span>
                          <span className="font-mono font-bold text-brand">{selectedUser.reraNumber}</span>
                        </div>
                      )}
                      {selectedUser.companyName && (
                        <div className="flex justify-between py-1 border-b border-[var(--border)]/40">
                          <span className="text-[var(--text-muted)]">Company</span>
                          <span className="font-semibold text-[var(--text-primary)]">{selectedUser.companyName}</span>
                        </div>
                      )}
                      <div className="flex justify-between py-1">
                        <span className="text-[var(--text-muted)]">Listings Count</span>
                        <span className="font-bold text-[var(--text-primary)]">{selectedUser.listings || 0} listings</span>
                      </div>
                      {selectedUser.adminNote && (
                        <div className="pt-2 border-t border-[var(--border)]/40">
                          <div className="flex items-center gap-1.5 mb-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">User Note for Admin</span>
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/20">Admin Only</span>
                          </div>
                          <div className="p-2.5 rounded-lg bg-amber-500/5 border border-amber-500/20 text-xs text-[var(--text-primary)] leading-relaxed whitespace-pre-line">
                            {selectedUser.adminNote}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {userDrawerTab === 'Ratings' && (
                    <div className="space-y-3">
                      {/* Overall Ratings Card */}
                      <div className="p-3 bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent border border-amber-500/20 rounded-xl">
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400 block">
                              Owner Rating Overview
                            </span>
                            <div className="flex items-baseline gap-2 mt-0.5">
                              <span className="text-2xl font-black text-[var(--text-primary)]">
                                {realRatings.averageRating ? Number(realRatings.averageRating).toFixed(1) : (selectedUser.rating ? Number(selectedUser.rating).toFixed(1) : '0.0')}
                              </span>
                              <span className="text-xs text-[var(--text-muted)]">/ 5.0</span>
                            </div>
                            <div className="flex items-center gap-1 mt-1">
                              {[1, 2, 3, 4, 5].map((star) => {
                                const currentRating = realRatings.averageRating || selectedUser.rating || 0;
                                return (
                                  <Star
                                    key={star}
                                    size={13}
                                    className={
                                      star <= Math.round(currentRating)
                                        ? 'fill-amber-400 text-amber-400'
                                        : 'text-gray-300 dark:text-gray-600'
                                    }
                                  />
                                );
                              })}
                              <span className="text-[11px] font-medium text-[var(--text-secondary)] ml-1.5">
                                ({realRatings.totalReviews || selectedUser.reviewsCount || selectedUser.reviewCount || 0} reviews)
                              </span>
                            </div>
                          </div>

                          {/* Mini Breakdown Bars */}
                          <div className="w-36 space-y-1 text-[9.5px]">
                            {[5, 4, 3, 2, 1].map((star) => {
                              const count = realRatings.breakdown?.[star] || 0;
                              const total = realRatings.totalReviews || 1;
                              const pct = Math.round((count / total) * 100);
                              return (
                                <div key={star} className="flex items-center gap-1.5">
                                  <span className="w-3 text-right text-[var(--text-muted)]">{star}★</span>
                                  <div className="flex-1 h-1.5 bg-[var(--border)] rounded-full overflow-hidden">
                                    <div
                                      className="h-full bg-amber-400 rounded-full"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                  <span className="w-5 text-right font-mono text-[var(--text-muted)]">{count}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Property Reviews List */}
                      <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                        <p className="text-[10px] text-[var(--text-muted)] font-semibold uppercase">
                          Reviews on Properties ({realRatings.reviews?.length || 0})
                        </p>
                        {(!realRatings.reviews || realRatings.reviews.length === 0) ? (
                          <div className="text-center py-6 bg-[var(--bg-muted)]/30 border border-[var(--border)]/60 rounded-xl text-xs text-[var(--text-muted)] space-y-1">
                            <Star size={20} className="mx-auto text-amber-400/50" />
                            <p className="font-semibold text-[var(--text-secondary)]">No reviews received yet</p>
                            <p className="text-[10.5px]">When buyers or tenants review listings posted by this owner, feedback will appear here.</p>
                          </div>
                        ) : (
                          realRatings.reviews.map((rev) => (
                            <div key={rev._id} className="p-2.5 bg-[var(--bg-muted)]/40 border border-[var(--border)] rounded-xl space-y-1.5 text-xs">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <Home size={11} className="text-brand shrink-0" />
                                    <span className="font-bold text-[var(--text-primary)] truncate">
                                      {rev.property?.title || 'Property Listing'}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2 text-[10px] text-[var(--text-muted)] mt-0.5">
                                    <span>By <strong className="text-[var(--text-secondary)]">{rev.reviewer?.name || rev.reviewerName || 'Verified User'}</strong></span>
                                    <span>•</span>
                                    <span>{new Date(rev.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-600 border border-amber-500/20 shrink-0">
                                  <Star size={10} className="fill-amber-400 text-amber-400" />
                                  <span className="font-bold text-[10.5px]">{rev.rating}</span>
                                </div>
                              </div>
                              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed italic">
                                "{rev.comment}"
                              </p>
                              {(rev.tag || (rev.tags && rev.tags.length > 0)) && (
                                <div className="flex flex-wrap gap-1 pt-0.5">
                                  {(rev.tags && rev.tags.length > 0 ? rev.tags : [rev.tag]).filter(Boolean).map((t, idx) => (
                                    <span key={idx} className="text-[9px] px-1.5 py-0.2 rounded bg-[var(--bg-surface)] border border-[var(--border)] text-[var(--text-muted)] font-medium">
                                      {t}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  {userDrawerTab === 'Documents' && (
                    <div className="space-y-2 text-xs">
                      <p className="text-[10px] text-[var(--text-muted)] font-semibold uppercase">Submitted Documents</p>
                      <div className="space-y-1.5">
                        <div className="p-2.5 bg-[var(--bg-muted)]/40 border border-[var(--border)] rounded-lg flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <FileText size={14} className="text-blue-500" />
                            <span>RERA Registration Certificate</span>
                          </div>
                          {selectedUser.verificationDocs?.reraCertificate ? (
                            <a
                              href={selectedUser.verificationDocs.reraCertificate}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[10.5px] font-bold text-brand hover:underline flex items-center gap-0.5"
                            >
                              <span>View</span>
                              <ExternalLink size={10} />
                            </a>
                          ) : (
                            <span className="text-[10px] text-[var(--text-muted)]">Not Uploaded</span>
                          )}
                        </div>

                        <div className="p-2.5 bg-[var(--bg-muted)]/40 border border-[var(--border)] rounded-lg flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <FileText size={14} className="text-purple-500" />
                            <span>Aadhaar / Identity Proof</span>
                          </div>
                          {selectedUser.verificationDocs?.aadhaarCard ? (
                            <a
                              href={selectedUser.verificationDocs.aadhaarCard}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[10.5px] font-bold text-brand hover:underline flex items-center gap-0.5"
                            >
                              <span>View</span>
                              <ExternalLink size={10} />
                            </a>
                          ) : (
                            <span className="text-[10px] text-[var(--text-muted)]">Not Uploaded</span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {userDrawerTab === 'Listings' && (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                      {realProperties.length === 0 ? (
                        <div className="text-center py-6 text-[var(--text-muted)] text-xs">
                          No listings posted yet.
                        </div>
                      ) : (
                        realProperties.map((p) => (
                          <div key={p._id} className="p-2 bg-[var(--bg-muted)]/40 border border-[var(--border)] rounded-lg flex items-center justify-between text-xs">
                            <div className="min-w-0 pr-2">
                              <p className="font-bold text-[var(--text-primary)] truncate">{p.title}</p>
                              <div className="flex items-center gap-2 text-[10px] text-[var(--text-muted)] mt-0.5">
                                <span>{p.city} • ₹{p.price}</span>
                                {p.rating > 0 && (
                                  <span className="inline-flex items-center gap-0.5 font-bold text-amber-600 bg-amber-500/10 px-1 py-0.2 rounded border border-amber-500/20 text-[9px]">
                                    <Star size={8} className="fill-amber-400 text-amber-400" />
                                    <span>{Number(p.rating).toFixed(1)}</span>
                                  </span>
                                )}
                              </div>
                            </div>
                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-600 shrink-0">
                              {p.approvalStatus || 'approved'}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {userDrawerTab === 'Enquiries' && (
                    <div className="text-center py-6 text-[var(--text-muted)] text-xs">
                      No customer leads or inquiries logged.
                    </div>
                  )}
                </div>
              )}

              {/* Bottom Actions */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => openEditUserModal(selectedUser)}
                  className="px-3 py-1.5 bg-[var(--bg-muted)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] border border-[var(--border)] rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Edit Profile
                </button>
                <button
                  type="button"
                  onClick={() => toggleUserStatus(selectedUser.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    selectedUser.status === 'Active'
                      ? 'bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 border border-rose-500/20'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  {selectedUser.status === 'Active' ? 'Suspend Account' : 'Activate Account'}
                </button>
              </div>

            </div>
          </div>
        );
      })()}

      {/* ─── 05. ADD USER MODAL (Clean, Aligned, Minimal) ─── */}
      {isAddUserModalOpen && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) setIsAddUserModalOpen(false); }}
          className="data-mobile-sheet fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div className="bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-2xl max-w-md w-full shadow-2xl border border-[var(--border)] p-5 space-y-4 relative">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">Add User Profile</h3>
                <p className="text-[10.5px] text-[var(--text-muted)]">Register a new user in the platform directory</p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddUserModalOpen(false)}
                className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleAddUserSubmit} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="block text-[10px] font-semibold text-[var(--text-muted)] uppercase">Full Name</label>
                <input
                  type="text"
                  required
                  value={newUser.name}
                  onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                  placeholder="e.g. Rahul Sharma"
                  className="w-full p-2 border border-[var(--border)] bg-[var(--bg-muted)]/50 focus:bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-lg outline-none focus:border-brand"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-semibold text-[var(--text-muted)] uppercase">Email Address</label>
                <input
                  type="email"
                  required
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  placeholder="e.g. rahul@example.com"
                  className="w-full p-2 border border-[var(--border)] bg-[var(--bg-muted)]/50 focus:bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-lg outline-none focus:border-brand"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-semibold text-[var(--text-muted)] uppercase">Phone Number</label>
                <input
                  type="text"
                  required
                  value={newUser.phone}
                  onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                  placeholder="e.g. +91 99887 76655"
                  className="w-full p-2 border border-[var(--border)] bg-[var(--bg-muted)]/50 focus:bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-lg outline-none focus:border-brand"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="block text-[10px] font-semibold text-[var(--text-muted)] uppercase">Role</label>
                  <select
                    value={newUser.role}
                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                    className="w-full p-2 border border-[var(--border)] rounded-lg bg-[var(--bg-muted)]/50 text-[var(--text-primary)] outline-none"
                  >
                    <option value="Buyer">Buyer</option>
                    <option value="Seller">Seller</option>
                    <option value="Tenant">Tenant</option>
                    <option value="Agent">Agent</option>
                    <option value="Builder">Builder</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-semibold text-[var(--text-muted)] uppercase">Status</label>
                  <select
                    value={newUser.status}
                    onChange={(e) => setNewUser({ ...newUser, status: e.target.value })}
                    className="w-full p-2 border border-[var(--border)] rounded-lg bg-[var(--bg-muted)]/50 text-[var(--text-primary)] outline-none"
                  >
                    <option value="Active">Active</option>
                    <option value="Blocked">Blocked</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                    <span>Admin Note (Optional)</span>
                    <span className="px-1 py-0.2 rounded text-[9px] font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/20">Admin Only</span>
                  </label>
                  <span className="text-[10px] text-[var(--text-muted)]">{(newUser.adminNote || '').length} chars</span>
                </div>
                <textarea
                  rows={2}
                  value={newUser.adminNote || ''}
                  onChange={(e) => setNewUser({ ...newUser, adminNote: e.target.value })}
                  placeholder="Private note visible only to admin..."
                  className="w-full p-2 bg-[var(--bg-surface)] border border-[var(--border)] rounded-lg text-xs outline-none focus:border-brand"
                />
              </div>

              <div className="flex items-center gap-2 py-1">
                <input
                  type="checkbox"
                  id="add-verify"
                  checked={newUser.isVerified}
                  onChange={(e) => setNewUser({ ...newUser, isVerified: e.target.checked })}
                  className="rounded border-[var(--border)] text-brand focus:ring-brand accent-brand cursor-pointer"
                />
                <label htmlFor="add-verify" className="text-xs font-semibold text-[var(--text-secondary)] select-none cursor-pointer">
                  Mark profile as KYC verified
                </label>
              </div>

              <div className="flex gap-2 pt-2 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => setIsAddUserModalOpen(false)}
                  className="flex-1 py-1.5 border border-[var(--border)] hover:bg-[var(--bg-muted)] text-[var(--text-secondary)] rounded-lg font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-1.5 bg-brand hover:bg-brand-dark text-white rounded-lg font-bold shadow-2xs cursor-pointer transition-colors"
                >
                  Create User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── 06. EDIT USER MODAL ─── */}
      {isEditUserModalOpen && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget) setIsEditUserModalOpen(false); }}
          className="data-mobile-sheet fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div className="bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-2xl max-w-md w-full shadow-2xl border border-[var(--border)] p-5 space-y-4 relative">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">Edit User Details</h3>
                <p className="text-[10px] text-[var(--text-muted)] font-mono">#{editUserData.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditUserModalOpen(false)}
                className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleEditUserSubmit} className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="block text-[10px] font-semibold text-[var(--text-muted)] uppercase">Full Name</label>
                <input
                  type="text"
                  required
                  value={editUserData.name}
                  onChange={(e) => setEditUserData({ ...editUserData, name: e.target.value })}
                  className="w-full p-2 border border-[var(--border)] bg-[var(--bg-muted)]/50 focus:bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-lg outline-none focus:border-brand"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-semibold text-[var(--text-muted)] uppercase">Email Address</label>
                <input
                  type="email"
                  required
                  value={editUserData.email}
                  onChange={(e) => setEditUserData({ ...editUserData, email: e.target.value })}
                  className="w-full p-2 border border-[var(--border)] bg-[var(--bg-muted)]/50 focus:bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-lg outline-none focus:border-brand"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-semibold text-[var(--text-muted)] uppercase">Phone Number</label>
                <input
                  type="text"
                  required
                  value={editUserData.phone}
                  onChange={(e) => setEditUserData({ ...editUserData, phone: e.target.value })}
                  className="w-full p-2 border border-[var(--border)] bg-[var(--bg-muted)]/50 focus:bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-lg outline-none focus:border-brand"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="block text-[10px] font-semibold text-[var(--text-muted)] uppercase">Role</label>
                  <select
                    value={editUserData.role}
                    onChange={(e) => setEditUserData({ ...editUserData, role: e.target.value })}
                    className="w-full p-2 border border-[var(--border)] rounded-lg bg-[var(--bg-muted)]/50 text-[var(--text-primary)] outline-none"
                  >
                    <option value="Buyer">Buyer</option>
                    <option value="Seller">Seller</option>
                    <option value="Tenant">Tenant</option>
                    <option value="Agent">Agent</option>
                    <option value="Builder">Builder</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-semibold text-[var(--text-muted)] uppercase">Status</label>
                  <select
                    value={editUserData.status}
                    onChange={(e) => setEditUserData({ ...editUserData, status: e.target.value })}
                    className="w-full p-2 border border-[var(--border)] rounded-lg bg-[var(--bg-muted)]/50 text-[var(--text-primary)] outline-none"
                  >
                    <option value="Active">Active</option>
                    <option value="Blocked">Blocked</option>
                  </select>
                </div>
              </div>

              {(editUserData.role === 'Agent' || editUserData.role === 'Builder') && (
                <div className="space-y-2 p-2.5 bg-blue-500/5 border border-blue-500/20 rounded-xl">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-semibold text-blue-600 uppercase">RERA Registration</label>
                    <input
                      type="text"
                      value={editUserData.reraNumber}
                      onChange={(e) => setEditUserData({ ...editUserData, reraNumber: e.target.value })}
                      placeholder="e.g. MAHARERA/A51800029381"
                      className="w-full p-1.5 bg-[var(--bg-surface)] border border-[var(--border)] rounded text-xs outline-none"
                    />
                  </div>
                  {editUserData.role === 'Builder' && (
                    <div className="space-y-1">
                      <label className="block text-[10px] font-semibold text-purple-600 uppercase">Company Name</label>
                      <input
                        type="text"
                        value={editUserData.companyName}
                        onChange={(e) => setEditUserData({ ...editUserData, companyName: e.target.value })}
                        placeholder="Company name..."
                        className="w-full p-1.5 bg-[var(--bg-surface)] border border-[var(--border)] rounded text-xs outline-none"
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">
                    <span>Admin Note (Optional)</span>
                    <span className="px-1 py-0.2 rounded text-[9px] font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/20">Admin Only</span>
                  </label>
                  <span className="text-[10px] text-[var(--text-muted)]">{(editUserData.adminNote || '').length} chars</span>
                </div>
                <textarea
                  rows={2}
                  value={editUserData.adminNote || ''}
                  onChange={(e) => setEditUserData({ ...editUserData, adminNote: e.target.value })}
                  placeholder="Private note visible only to admin..."
                  className="w-full p-2 bg-[var(--bg-surface)] border border-[var(--border)] rounded-lg text-xs outline-none focus:border-brand"
                />
              </div>

              <div className="flex items-center gap-2 py-1">
                <input
                  type="checkbox"
                  id="edit-verify"
                  checked={editUserData.isVerified}
                  onChange={(e) => setEditUserData({ ...editUserData, isVerified: e.target.checked })}
                  className="rounded border-[var(--border)] text-brand focus:ring-brand accent-brand cursor-pointer"
                />
                <label htmlFor="edit-verify" className="text-xs font-semibold text-[var(--text-secondary)] select-none cursor-pointer">
                  Mark profile as KYC verified
                </label>
              </div>

              <div className="flex gap-2 pt-2 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => setIsEditUserModalOpen(false)}
                  className="flex-1 py-1.5 border border-[var(--border)] hover:bg-[var(--bg-muted)] text-[var(--text-secondary)] rounded-lg font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-1.5 bg-brand hover:bg-brand-dark text-white rounded-lg font-bold shadow-2xs cursor-pointer transition-colors"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── 07. DELETE CONFIRMATION MODAL ─── */}
      {showDeleteModal && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget && !isDeleting) setShowDeleteModal(false); }}
          className="data-mobile-sheet fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div className="w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
                <Trash2 size={18} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  Delete User Account?
                </h3>
                <p className="text-xs text-[var(--text-muted)]">This action cannot be undone.</p>
              </div>
            </div>

            <div className="p-3 bg-[var(--bg-muted)]/50 rounded-xl border border-[var(--border)] text-xs text-[var(--text-secondary)] space-y-1">
              <p>
                Permanently removing <strong className="text-[var(--text-primary)]">{userToDelete?.name}</strong> ({userToDelete?.email}).
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setShowDeleteModal(false)}
                className="px-3.5 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmDeleteExecution}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <RefreshCw size={12} className="animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={12} />
                    <span>Confirm Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── 08. REJECTION REASON MODAL ─── */}
      {showRejectModal && rejectingUser && (
        <div 
          onClick={(e) => { if (e.target === e.currentTarget && !isSubmittingReject) setShowRejectModal(false); }}
          className="data-mobile-sheet fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <div className="w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl shadow-xl p-5 space-y-3.5">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
              <div className="flex items-center gap-2">
                <XCircle size={16} className="text-rose-500" />
                <h3 className="text-sm font-bold text-[var(--text-primary)]">Reject Verification Request</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRejectModal(false)}
                className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            <p className="text-xs text-[var(--text-muted)]">
              Specify reason for declining verification for <span className="font-bold text-[var(--text-primary)]">{rejectingUser.name}</span>.
            </p>

            <div className="space-y-1.5">
              {[
                'Document verification incomplete or mismatch',
                'Invalid or expired RERA registration certificate',
                'Identity proof could not be authenticated',
                'Duplicate professional profile'
              ].map((r, idx) => (
                <label
                  key={idx}
                  className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                    rejectReason === r
                      ? 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-400 font-semibold'
                      : 'bg-[var(--bg-muted)]/40 border-[var(--border)] text-[var(--text-secondary)]'
                  }`}
                >
                  <input
                    type="radio"
                    name="rejectReasonRadio"
                    checked={rejectReason === r}
                    onChange={() => setRejectReason(r)}
                    className="accent-rose-500"
                  />
                  <span>{r}</span>
                </label>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => setShowRejectModal(false)}
                className="px-3 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSubmittingReject}
                onClick={confirmRejectionSubmit}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold shadow-xs cursor-pointer transition-colors flex items-center gap-1.5"
              >
                {isSubmittingReject ? (
                  <>
                    <RefreshCw size={12} className="animate-spin" />
                    <span>Rejecting...</span>
                  </>
                ) : (
                  <>
                    <XCircle size={13} />
                    <span>Confirm Rejection</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── 09. IN-APP TOAST NOTIFICATION ─── */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 animate-in slide-in-from-bottom-5 duration-200">
          <div className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl shadow-xl border backdrop-blur-md text-xs font-semibold ${
            toast.type === 'success'
              ? 'bg-emerald-950/90 text-emerald-100 border-emerald-500/40 shadow-emerald-950/30'
              : toast.type === 'error'
              ? 'bg-rose-950/90 text-rose-100 border-rose-500/40 shadow-rose-950/30'
              : 'bg-slate-900/90 text-slate-100 border-slate-700 shadow-slate-950/30'
          }`}>
            {toast.type === 'success' && <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />}
            {toast.type === 'error' && <AlertCircle size={15} className="text-rose-400 shrink-0" />}
            {toast.type === 'info' && <Info size={15} className="text-blue-400 shrink-0" />}

            <span className="leading-snug">{toast.message}</span>

            <button
              type="button"
              onClick={() => setToast(null)}
              className="ml-2 p-1 rounded-md hover:bg-white/10 text-white/70 hover:text-white transition-colors cursor-pointer"
              title="Dismiss notification"
            >
              <X size={12} />
            </button>
          </div>
        </div>
      )}

    </div>
  );
};

export default UserManagement;
