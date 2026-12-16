import { createPortal } from 'react-dom';
import './ListingWorkspace.css';
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useLocation, useSearchParams, useNavigate } from 'react-router-dom';
import AdminLoader from '../components/common/AdminLoader';
import SmoothImage from '../components/common/SmoothImage';
import ProjectLocationPicker from '../components/common/ProjectLocationPicker';
import { hasCompleteListingAddress, parseListingPin } from '../utils/listingMapLocation';
import API, { getMediaUrl } from '../api/api';
import Badge from '../components/ui/Badge';
import {
  HardHat,
  Award,
  Layers,
  MapPin,
  FileCheck,
  Search,
  ShieldAlert,
  ShieldCheck,
  Ban,
  CheckCircle,
  CheckCircle2,
  X,
  XCircle,
  Trash2,
  Check,
  Copy,
  ExternalLink,
  Phone,
  Mail,
  AlertCircle,
  FileText,
  Eye,
  ZoomIn,
  ZoomOut,
  RotateCw,
  RotateCcw,
  Building2,
  Building,
  Clock,
  Sparkles,
  Tag,
  RefreshCw,
  AlertTriangle,
  Play,
  Film,
  List,
  LayoutGrid,
  ChevronRight,
  SlidersHorizontal,
  Home,
  CheckCheck,
  Plus,
  Upload,
  ChevronLeft,
  User,
  Pencil,
  Key
} from 'lucide-react';

const INITIAL_ADD_BUILDER_FORM = {
  name: '',
  phone: '',
  email: '',
  companyName: '',
  reraNumber: '',
  gstNumber: '',
  yearsInBusiness: '5-10 yrs',
  cityOfOperation: '',
  reraCertificateFile: null,
  reraCertificatePreview: '',
  panCardFile: null,
  panCardPreview: '',
  companyLogoFile: null,
  companyLogoPreview: '',
  unitsDelivered: '0',
  bio: '',
  isIsoCertified: false,
  builderVerificationStatus: 'approved',
  adminNote: '',
};

const YEARS_IN_BUSINESS_OPTIONS = ['< 2 yrs', '2-5 yrs', '5-10 yrs', '10+ yrs'];

const LISTING_AMENITY_PRESETS = [
  'Clubhouse',
  'Swimming Pool',
  'Gymnasium',
  '24x7 Security',
  'Power Backup',
  'Lift',
  'Covered Parking',
  'Children Play Area',
  'Landscaped Garden',
  'CCTV Surveillance',
  'Intercom',
  'Rainwater Harvesting',
  'Solar Panels',
  'Jogging Track',
  'EV Charging',
  'Multipurpose Hall',
  'Senior Citizen Sitout',
  'Indoor Games',
];

const INITIAL_ADD_LISTING_FORM = {
  developerId: '',
  itemType: 'project', // 'project' | 'property'
  // Step 1: Basic Info, Multiple RERA & Location
  title: '',
  category: 'Residential',
  propertyType: 'Apartment',
  listingFor: 'Sale',
  projectStatus: 'Under Construction',
  projectTagline: '',
  projectWebsite: '',
  launchDate: '',
  reraExpiryDate: '',
  reraList: [{ name: 'Phase 1', reraNumber: '' }],
  city: '',
  locality: '',
  state: '',
  fullAddress: '',
  pincode: '',
  latitude: '',
  longitude: '',
  possessionDate: 'Dec 2026',
  loanApproved: false,
  ocReceived: false,
  ccReceived: false,
  keyHandover: false,
  // Step 2: Highlights, BHK Configs, Specs & Installments
  totalUnits: '',
  openSpacePercentage: '',
  towers: '1',
  floors: '',
  price: '',
  bedrooms: '',
  carpetArea: '',
  builtUpArea: '',
  totalFloors: '',
  furnishing: 'Unfurnished',
  facingDirection: '',
  parking: '1 covered',
  bhkConfigurations: [],
  allowInstallments: false,
  installmentDetails: {
    downPaymentPercentage: '20',
    downPaymentAmount: '',
    numberOfInstallments: '12',
    installmentFrequency: 'Monthly',
    interestRate: '0',
    termsAndConditions: '',
  },
  // Step 3: Amenities, Nearby Landmarks & Description
  amenities: ['24x7 Security', 'Lift', 'Power Backup'],
  customAmenityInput: '',
  nearbyLandmarks: [{ locationName: '', distance: '' }],
  vastuCompliant: false,
  description: '',
  // Step 4: Photos, Short Videos & Plans
  mediaFiles: [], // [{ file, preview }]
  videoFiles: [], // [{ file, name, size }]
  masterPlanFile: null,
  floorPlanFile: null,
  brochureFile: null,
  existingMediaUrls: [], // retained URLs when editing
  existingVideoUrls: [], // retained video URLs when editing
  existingMasterPlanUrl: '',
  existingFloorPlanUrl: '',
  existingBrochureUrl: '',
  // Step 5: Publish Status & Admin Note
  approvalStatus: 'approved',
  adminNote: '',
};

const PRESET_REJECT_REASONS = [
  'RERA License documents verification incomplete, expired, or mismatch with state authority',
  'Company PAN card name does not match registered commercial entity name',
  'GSTIN validation failed or invalid corporate registration proof',
  'Uploaded documents are illegible or blurry — please re-upload clear color scans',
  'Corporate office verification and director authorization pending',
  'Blueprint structural plans or environmental clearance not attached'
];

function getPossessionDateOptions(today = new Date()) {
  const start = today.getFullYear() * 2 + Number(today.getMonth() > 5);
  return Array.from({ length: 6 }, (_, offset) => {
    const half = start + offset;
    return `${half % 2 ? 'Dec' : 'June'} ${Math.floor(half / 2)}`;
  });
}

function BuilderPriority({ builder, saving, onSave }) {
  const rank = builder.priority || 0;
  return (
    <div className="listing-priority">
      <input type="number" min="0" max="999" inputMode="numeric" key={`${builder._id}-${rank}`}
        defaultValue={rank} disabled={saving} aria-label={`App priority rank for ${builder.name}`}
        title="0 uses the default order. 1 is the top position on the app."
        onBlur={(event) => {
          const value = Math.max(0, parseInt(event.target.value, 10) || 0);
          if (value !== rank) onSave(builder, value, event.target);
        }}
        onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
      />
      <span className="listing-priority-rank">{rank > 0 ? `Rank ${rank}` : 'Default order'}</span>
    </div>
  );
}

export default function BuilderManagement() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // ── 01. Module Pipeline State ('builders' | 'projects') ───────────────────
  const [activeTab, setActiveTab] = useState(() => {
    if (location.pathname.includes('/projects') || searchParams.get('tab') === 'projects') {
      return 'projects';
    }
    return 'builders';
  });

  // ── 02. Data States ───────────────────────────────────────────────────────
  const [builders, setBuilders] = useState([]);
  const [projects, setProjects] = useState([]);
  const [properties, setProperties] = useState([]);
  const [isLoadingBuilders, setIsLoadingBuilders] = useState(true);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [isLoadingProperties, setIsLoadingProperties] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState('Just now');
  const lastSyncTimestampRef = useRef(Date.now());

  // ── 03. Filter & View States ──────────────────────────────────────────────
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All'); // 'All' | 'Pending' | 'Approved' | 'Suspended'
  const [secondaryFilter, setSecondaryFilter] = useState('ALL'); // Builders: 'ALL'|'RERA_DOC'|'ISO'|'HIGH_TRUST' ; Projects: 'ALL'|'RESIDENTIAL'|'COMMERCIAL'|'READY'|'UNDER_CONST'
  const [selectedBuilderFilter, setSelectedBuilderFilter] = useState('ALL'); // 'ALL' | builderId
  const [inventoryTypeFilter, setInventoryTypeFilter] = useState('ALL'); // 'ALL' | 'PROJECTS' | 'PROPERTIES'
  const [drawerInventoryType, setDrawerInventoryType] = useState('ALL'); // 'ALL' | 'PROJECTS' | 'PROPERTIES'
  const [togglingLiveId, setTogglingLiveId] = useState(null);
  const [savingPriorityId, setSavingPriorityId] = useState(null);
  const [showAllColumns, setShowAllColumns] = useState(false);
  const [viewMode, setViewMode] = useState(() => {
    try {
      return localStorage.getItem('builders_projects_view') || 'table';
    } catch {
      return 'table';
    }
  });

  const handleSetViewMode = (mode) => {
    setViewMode(mode);
    try {
      localStorage.setItem('builders_projects_view', mode);
    } catch {
      // ignore
    }
  };

  // ── 04. Sliding Switch Refs & Geometries ──────────────────────────────────
  const moduleTabRefs = useRef({});
  const [moduleIndicatorStyle, setModuleIndicatorStyle] = useState({ left: 4, width: 0, opacity: 0 });

  const statusTabRefs = useRef({});
  const [statusIndicatorStyle, setStatusIndicatorStyle] = useState({ left: 4, width: 0, opacity: 0 });

  const viewModeRefs = useRef({});
  const [viewModeIndicatorStyle, setViewModeIndicatorStyle] = useState({ left: 4, width: 0, opacity: 0 });

  // ── 05. Drawer & Selection States ─────────────────────────────────────────
  const [selectedBuilder, setSelectedBuilder] = useState(null);
  const [selectedProject, setSelectedProject] = useState(null);
  const [builderDrawerTab, setBuilderDrawerTab] = useState('overview'); // 'overview' | 'docs' | 'credentials'
  const [projectDrawerTab, setProjectDrawerTab] = useState('overview'); // 'overview' | 'gallery' | 'investment'

  // ── 06. Modal States ──────────────────────────────────────────────────────
  const [rejectPrompt, setRejectPrompt] = useState(null); // { item, type: 'builder' | 'project' }
  const [selectedRejectReason, setSelectedRejectReason] = useState(PRESET_REJECT_REASONS[0]);
  const [customRejectNote, setCustomRejectNote] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(null); // { item, type: 'builder' | 'project' }
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);

  // Investment Score Modal
  const [editingScoreProject, setEditingScoreProject] = useState(null);
  const [scoreForm, setScoreForm] = useState({
    connectivity: 9.0,
    rentalPotential: 8.5,
    growthPotential: 9.0,
    familyLiving: 8.8,
    futureDemand: 9.0,
  });
  const [isSavingScore, setIsSavingScore] = useState(false);

  // Document & Video Lightbox
  const [lightboxDoc, setLightboxDoc] = useState(null); // { url, title, type }
  const [zoomLevel, setZoomLevel] = useState(1);
  const [rotation, setRotation] = useState(0);

  // Add / Edit Builder 3-Step Modal (Mirrors Mobile App Developer Flow)
  const [isAddBuilderOpen, setIsAddBuilderOpen] = useState(false);
  const [editingBuilderId, setEditingBuilderId] = useState(null);
  const [addBuilderStep, setAddBuilderStep] = useState(1);
  const [addBuilderForm, setAddBuilderForm] = useState(INITIAL_ADD_BUILDER_FORM);
  const [isCreatingBuilder, setIsCreatingBuilder] = useState(false);

  // Add / Edit Property or Project 5-Step Mobile-Parity Wizard Modal
  const [isAddListingOpen, setIsAddListingOpen] = useState(false);
  const [editingListingId, setEditingListingId] = useState(null);
  const [addListingStep, setAddListingStep] = useState(1);
  const [addListingForm, setAddListingForm] = useState(INITIAL_ADD_LISTING_FORM);
  const [isCreatingListing, setIsCreatingListing] = useState(false);
  const [isProjectMapPickerOpen, setIsProjectMapPickerOpen] = useState(false);

  // Edit Target Chooser Modal (Builder Profile vs Builder's Projects / Properties)
  const [editTargetBuilder, setEditTargetBuilder] = useState(null);

  // Toast feedback
  const [toast, setToast] = useState(null);
  const toastTimeoutRef = useRef(null);

  const showToast = (message, type = 'success') => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToast({ message, type });
    toastTimeoutRef.current = setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  const copyToClipboard = (text, label = 'Text') => {
    if (!text || text === 'N/A') return;
    navigator.clipboard?.writeText(text);
    showToast(`${label} copied to clipboard!`, 'info');
  };

  const getDocumentUrl = (url) => getMediaUrl(url);
  const isInvalidLogoPlaceholder = (url) =>
    !url || /default-avatar\.png$/i.test(String(url)) || /\[object\s+Object\]/i.test(String(url));
  const getBuilderLogoUrl = (u) => {
    const raw = !isInvalidLogoPlaceholder(u?.builderDocs?.companyLogo)
      ? u.builderDocs.companyLogo
      : (!isInvalidLogoPlaceholder(u?.profilePicture) ? u.profilePicture : '');
    return raw ? getDocumentUrl(raw) : '';
  };

  const getCardHeroImage = (item) => {
    const firstPhoto = item?.photos?.[0];
    if (firstPhoto) return getDocumentUrl(firstPhoto);
    const galleryImg = Array.isArray(item?.gallery)
      ? item.gallery.find((g) => g?.url && g.type !== 'video' && g.type !== 'pdf' && !/\.pdf(\?|$)/i.test(g.url))?.url
      : '';
    if (galleryImg) return getDocumentUrl(galleryImg);
    const bhkPlanImg = Array.isArray(item?.bhkConfigurations)
      ? item.bhkConfigurations
          .map((b) => b?.planImage || b?.floorPlanUrl || b?.floorPlan || '')
          .find((url) => url && !/\.pdf(\?|$)/i.test(url))
      : '';
    if (bhkPlanImg) return getDocumentUrl(bhkPlanImg);
    const planFallback = [item?.masterPlanUrl, item?.floorPlanUrl].find((u) => u && !/\.pdf(\?|$)/i.test(u));
    return planFallback ? getDocumentUrl(planFallback) : '';
  };

  const renderBhkPlanChips = (item) => {
    const configs = Array.isArray(item?.bhkConfigurations) ? item.bhkConfigurations : [];
    const withLabel = configs.filter((b) => String(b?.bhkType || b?.bhk || '').trim());
    if (withLabel.length === 0) return null;

    return (
      <div className="flex flex-wrap gap-1.5 mt-2" onClick={(e) => e.stopPropagation()}>
        {withLabel.map((bhk, idx) => {
          const label = String(bhk.bhkType || bhk.bhk || '').trim();
          const planUrl = getDocumentUrl(bhk.planImage || bhk.floorPlanUrl || bhk.floorPlan || '');
          const isPdf = /\.pdf(\?|$)/i.test(planUrl);
          return planUrl ? (
            <button
              key={`bhk-chip-${idx}`}
              type="button"
              onClick={() => openDocumentPreview(planUrl, `${item.title || 'Listing'} - ${label} Floor Plan`)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-brand/10 hover:bg-brand/20 text-brand border border-brand/25 text-[10px] font-semibold transition-colors cursor-pointer"
              title={`View ${label} Floor Plan`}
            >
              <FileText size={10} className="shrink-0" />
              <span>{label}</span>
              <span className="opacity-80">• {isPdf ? 'PDF' : 'Plan'}</span>
            </button>
          ) : (
            <span
              key={`bhk-chip-${idx}`}
              className="inline-flex items-center px-2 py-0.5 rounded-md bg-[var(--bg-muted)] text-[var(--text-muted)] text-[10px] font-medium"
            >
              {label}
            </span>
          );
        })}
      </div>
    );
  };

  const formatCurrency = (amount) => {
    if (!amount || isNaN(amount)) return 'Price on Request';
    const num = Number(amount);
    if (num >= 10000000) return `₹${(num / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`;
    if (num >= 100000) return `₹${(num / 100000).toFixed(2).replace(/\.00$/, '')} L`;
    return `₹${num.toLocaleString('en-IN')}`;
  };

  const getRelativeTime = (dateString) => {
    if (!dateString) return 'Recent';
    try {
      const diffMs = Date.now() - new Date(dateString).getTime();
      const diffMins = Math.floor(diffMs / 60000);
      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
      const diffDays = Math.floor(diffHours / 24);
      if (diffDays === 1) return 'Yesterday';
      if (diffDays < 7) return `${diffDays}d ago`;
      return new Date(dateString).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    } catch (_) {
      return 'Recent';
    }
  };

  const formatCleanAddress = (raw) => {
    if (!raw || typeof raw !== 'string') return 'Registered Corporate Address';
    const parts = raw.split(',').map((p) => p.trim()).filter(Boolean);
    const seen = new Set();
    const cleaned = [];
    for (const part of parts) {
      const key = part.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        cleaned.push(part);
      }
    }
    return cleaned.length > 0 ? cleaned.join(', ') : raw;
  };

  // ── 07. Data Fetching ─────────────────────────────────────────────────────
  const fetchBuilders = useCallback(async () => {
    setIsLoadingBuilders(true);
    try {
      const response = await API.get('/admin/users?role=builder');
      const data = response.data;
      if (data?.status === 'success' && data.data?.users) {
        const mapped = data.data.users.map((u) => {
          let status = 'Pending';
          if (u.builderVerificationStatus === 'approved') status = 'Approved';
          else if (u.builderVerificationStatus === 'rejected') status = 'Rejected';
          else if (u.builderVerificationStatus === 'unverified') status = 'Pending';
          else if (u.status === 'Blocked') status = 'Suspended';

          const reraDoc = getDocumentUrl(u.builderDocs?.reraCertificate);
          const panDoc = getDocumentUrl(u.builderDocs?.panCard);
          const logoDoc = getBuilderLogoUrl(u);

          return {
            id: `BLD-${u._id.slice(-4).toUpperCase()}`,
            _id: u._id,
            name: u.companyName || u.name,
            companyName: u.companyName || u.name,
            applicantName: u.name,
            rera: u.reraNumber || 'Pending Check',
            exp: parseInt(u.yearsInBusiness, 10) || 0,
            yearsInBusinessText: u.yearsInBusiness
              ? (String(u.yearsInBusiness).toLowerCase().includes('yr') ? String(u.yearsInBusiness) : `${u.yearsInBusiness} yrs`)
              : 'Not specified',
            delivered: parseInt(u.unitsDelivered, 10) || 0,
            trust: u.builderVerificationStatus === 'approved' ? (u.rating ? Math.round(u.rating * 20) : 100) : u.builderVerificationStatus === 'pending' ? 55 : 30,
            status,
            builderVerificationStatus: u.builderVerificationStatus || 'pending',
            isLive: Boolean(u.isLive),
            priority: Number(u.priority) || 0,
            user: u.email || u.phone || 'N/A',
            email: u.email || 'N/A',
            phone: u.phone || 'N/A',
            cityOfOperation: u.cityOfOperation || (u.address?.city) || 'India',
            corporateAddress: u.address?.formattedAddress || (u.cityOfOperation ? `${u.cityOfOperation}, India` : 'Registered Address'),
            cin: u.cin || 'Not provided',
            gstin: u.gstNumber || 'Pending Submission',
            pan: panDoc ? 'PAN Uploaded' : 'N/A',
            builderDocs: {
              reraCertificate: reraDoc,
              panCard: panDoc,
              companyLogo: logoDoc
            },
            hasReraDoc: Boolean(reraDoc),
            hasPanDoc: Boolean(panDoc),
            hasLogoDoc: Boolean(logoDoc),
            bio: u.bio || '',
            isIsoCertified: Boolean(u.isIsoCertified),
            internalRiskRating: u.builderVerificationStatus === 'approved' ? 'Tier-1 A+ (Verified)' : u.builderVerificationStatus === 'pending' ? 'Tier-2 (Under Audit)' : 'High Watchlist',
            accountManager: 'Executive Admin',
            internalNotes: u.builderRejectionReason ? `Audit Note: ${u.builderRejectionReason}` : 'Company profile submitted for platform verification.',
            adminNote: u.adminNote || '',
            rawEmail: u.email || '',
            rawPhone: u.phone || '',
            rawReraNumber: u.reraNumber || '',
            rawGstNumber: u.gstNumber || '',
            rawYearsInBusiness: u.yearsInBusiness || '5-10 yrs',
            rawUnitsDelivered: u.unitsDelivered !== undefined && u.unitsDelivered !== null ? String(u.unitsDelivered) : '0',
            createdAt: u.createdAt,
            updatedAt: u.updatedAt
          };
        });
        setBuilders(mapped);
      }
    } catch (err) {
      console.error('Error fetching builders:', err);
    } finally {
      setIsLoadingBuilders(false);
    }
  }, []);

  const fetchInventory = useCallback(async () => {
    setIsLoadingProjects(true);
    setIsLoadingProperties(true);
    try {
      const [projRes, propRes] = await Promise.allSettled([
        API.get('/admin/projects', { params: { limit: 1000 } }),
        API.get('/admin/properties', { params: { limit: 1000 } })
      ]);

      const isVideoUrl = (url) => {
        if (!url || typeof url !== 'string') return false;
        try {
          const decoded = decodeURIComponent(url).toLowerCase();
          const clean = decoded.split('?')[0];
          return (
            /\.(mp4|webm|mov|m4v|mkv|avi|3gp)$/i.test(clean) ||
            decoded.includes('/video/') ||
            decoded.includes('/videos/') ||
            decoded.includes('video/mp4') ||
            decoded.includes('format=mp4') ||
            decoded.includes('contenttype=video')
          );
        } catch (_) {
          return /\.(mp4|webm|mov|m4v|mkv|avi|3gp)/i.test(url) || url.toLowerCase().includes('video');
        }
      };

      if (projRes.status === 'fulfilled' && projRes.value?.data?.status === 'success' && projRes.value.data.data?.projects) {
        const mapped = projRes.value.data.data.projects.map((p) => {
          let status = 'Draft';
          if (p.isSold) status = 'Sold';
          else if (p.approvalStatus === 'approved') status = 'Published';
          else if (p.approvalStatus === 'rejected') status = 'Archived';

          const invScore = p.investmentScore || {
            overall: 0,
            grade: 'Not Rated',
            metrics: {
              connectivity: 0,
              rentalPotential: 0,
              growthPotential: 0,
              familyLiving: 0,
              futureDemand: 0,
            },
          };

          const rawPhotos = Array.isArray(p.projectPhotos) ? p.projectPhotos : [];
          const rawVideos = Array.isArray(p.projectVideos) ? p.projectVideos : [];
          const photos = rawPhotos.filter(u => !isVideoUrl(u));
          const videos = [...rawVideos, ...rawPhotos.filter(u => isVideoUrl(u))];
          const gallery = Array.isArray(p.gallery) && p.gallery.length > 0
            ? p.gallery
            : [
                ...photos.map(url => ({ url: getDocumentUrl(url), type: 'image' })),
                ...videos.map(url => ({ url: getDocumentUrl(url), type: 'video' })),
              ];

          const firstBhk = Array.isArray(p.bhkConfigurations) && p.bhkConfigurations.length > 0 ? p.bhkConfigurations[0] : null;
          const priceDisplay = firstBhk?.minPrice > 0
            ? `${formatCurrency(firstBhk.minPrice)} onwards`
            : p.price > 0
            ? formatCurrency(p.price)
            : 'Price on Request';

          return {
            id: p.submissionId || `PRJ-${p._id.slice(-4).toUpperCase()}`,
            _id: p._id,
            title: p.projectName || 'Untitled Project',
            builder: p.developerName || p.developer?.companyName || p.developer?.name || 'Developer Entity',
            developerId: p.developer?._id || p.developer || null,
            developerEmail: p.developer?.email || '',
            developerPhone: p.developer?.phone || '',
            location: `${p.locality ? p.locality + ', ' : ''}${p.city || 'India'}`,
            city: p.city || 'India',
            locality: p.locality || '',
            fullAddress: p.fullAddress || '',
            pincode: p.pincode || '',
            state: p.state || '',
            towers: p.towers ?? '',
            floors: p.floors ?? '',
            adminNote: p.adminNote || '',
            score: invScore.overall || (p.approvalStatus === 'approved' ? 9.2 : 7.0),
            investmentScore: invScore,
            status,
            approvalStatus: p.approvalStatus || 'pending',
            units: `${p.totalUnits || 0} Units`,
            totalUnits: p.totalUnits || 0,
            stage: p.projectStatus || 'Under construction',
            category: p.projectType || 'Residential',
            reraNumbers: Array.isArray(p.reraNumbers) && p.reraNumbers.length > 0
              ? p.reraNumbers.map((r, idx) => {
                  if (typeof r === 'string') return { name: `Phase ${idx + 1}`, reraNumber: r };
                  return { name: r.name || `Phase ${idx + 1}`, reraNumber: r.reraNumber || '' };
                }).filter(r => r.reraNumber)
              : (p.reraProjectNumber ? [{ name: 'Phase 1', reraNumber: p.reraProjectNumber }] : []),
            reraNumber: (Array.isArray(p.reraNumbers) && p.reraNumbers[0]?.reraNumber) || (typeof p.reraNumbers?.[0] === 'string' ? p.reraNumbers[0] : '') || p.reraProjectNumber || 'Pending',
            possessionDate: p.possessionDate || 'Dec 2026',
            description: p.description || p.shortDescription || 'Residential/Commercial developer project development.',
            price: firstBhk?.minPrice || p.price || 0,
            priceDisplay,
            itemType: 'project',
            loanApproved: Boolean(p.loanApproved),
            ocReceived: Boolean(p.ocReceived),
            ccReceived: Boolean(p.ccReceived),
            photos: photos.map(getDocumentUrl),
            videos: videos.map(getDocumentUrl),
            rawPhotos: photos,
            rawVideos: videos,
            gallery,
            projectTagline: p.projectTagline || '',
            projectWebsite: p.projectWebsite || '',
            launchDate: p.launchDate || '',
            reraExpiryDate: p.reraExpiryDate || '',
            openSpacePercentage: p.openSpacePercentage ?? '',
            bhkConfigurations: Array.isArray(p.bhkConfigurations) ? p.bhkConfigurations : [],
            amenities: Array.isArray(p.amenities) ? p.amenities : [],
            nearbyLandmarks: Array.isArray(p.nearbyLandmarks) ? p.nearbyLandmarks : [],
            vastuCompliant: Boolean(p.vastuCompliant),
            masterPlanUrl: p.masterPlanUrl || '',
            floorPlanUrl: p.floorPlanUrl || '',
            brochureUrl: p.brochureUrl || '',
            locationCoords: Array.isArray(p.location?.coordinates) ? p.location.coordinates : null,
            createdAt: p.createdAt,
            updatedAt: p.updatedAt,
            rejectionReason: p.rejectionReason || '',
            isSold: Boolean(p.isSold),
            saleStatus: p.saleStatus || (p.isSold ? 'sold' : 'available'),
          };
        });
        setProjects(mapped);
      }

      if (propRes.status === 'fulfilled' && propRes.value?.data?.status === 'success') {
        const rawProps = propRes.value.data.data?.properties || [];
        const mappedProps = rawProps.map((p) => {
          let status = 'Draft';
          if (p.isSold) status = 'Sold';
          else if (p.approvalStatus === 'approved') status = 'Published';
          else if (p.approvalStatus === 'rejected') status = 'Archived';
          else status = 'Pending';

          const rawImages = Array.isArray(p.images) && p.images.length > 0 ? p.images : (Array.isArray(p.photos) ? p.photos : []);
          const rawVideos = Array.isArray(p.videos) ? p.videos : (Array.isArray(p.propertyVideos) ? p.propertyVideos : []);
          const pureImages = rawImages.filter(u => !isVideoUrl(u));
          const allVideos = [...rawVideos, ...rawImages.filter(u => isVideoUrl(u))];
          const gallery = Array.isArray(p.gallery) && p.gallery.length > 0
            ? p.gallery
            : [
                ...pureImages.map(url => ({ url: getDocumentUrl(url), type: 'image' })),
                ...allVideos.map(url => ({ url: getDocumentUrl(url), type: 'video' })),
              ];

          const devId = p.owner?._id || p.owner || null;
          const devName = p.owner?.companyName || p.owner?.name || p.ownerName || 'Builder Entity';

          return {
            id: p.customPropertyId || (p._id ? `#GBM-${String(p._id).slice(-4).toUpperCase()}` : 'PROP'),
            _id: p._id,
            title: p.title || 'Untitled Property',
            builder: devName,
            developerId: devId,
            developerEmail: p.owner?.email || '',
            developerPhone: p.owner?.phone || '',
            location: `${p.locality ? p.locality + ', ' : ''}${p.city || 'India'}`,
            city: p.city || 'India',
            locality: p.locality || '',
            fullAddress: p.fullAddress || '',
            pincode: p.pincode || '',
            state: p.state || '',
            listingFor: p.listingFor || 'Sale',
            bedrooms: p.bedrooms ?? '',
            carpetArea: p.carpetArea ?? '',
            builtUpArea: p.builtUpArea ?? '',
            possessionDate: p.possessionDate || '',
            adminNote: p.adminNote || '',
            score: p.investmentScore?.overall || 7.0,
            investmentScore: p.investmentScore || { overall: 7.0, grade: 'B', metrics: {} },
            status,
            approvalStatus: p.approvalStatus || 'pending',
            units: p.bedrooms ? `${p.bedrooms} BHK` : `${p.carpetArea || p.builtUpArea || 0} sq.ft`,
            totalUnits: 1,
            stage: p.possessionDate ? `Possession: ${p.possessionDate}` : 'Ready to Move',
            category: p.category || 'Residential',
            propertyType: p.propertyType || 'Apartment',
            price: p.price || 0,
            priceDisplay: p.price ? formatCurrency(p.price) : 'Price on Request',
            itemType: 'property',
            photos: pureImages.map(getDocumentUrl),
            videos: allVideos.map(getDocumentUrl),
            rawPhotos: pureImages,
            rawVideos: allVideos,
            gallery,
            description: p.description || '',
            userRole: p.userRole || p.owner?.role || '',
            postedByRole: p.postedByRole || '',
            listingAs: p.listingAs || '',
            reraNumber: p.reraNumber || '',
            reraNumbers: Array.isArray(p.reraNumbers) ? p.reraNumbers : [],
            bhkConfigurations: Array.isArray(p.bhkConfigurations) ? p.bhkConfigurations : [],
            amenities: Array.isArray(p.amenities) ? p.amenities : [],
            loanApproved: Boolean(p.loanApproved),
            ocReceived: Boolean(p.ocReceived),
            ccReceived: Boolean(p.ccReceived),
            totalFloors: p.totalFloors || '',
            furnishing: p.furnishing || 'Unfurnished',
            facingDirection: p.facingDirection || '',
            parking: p.parking || '1 covered',
            allowInstallments: Boolean(p.allowInstallments),
            installmentDetails: p.installmentDetails || null,
            keyHandover: Boolean(p.keyHandover),
            locationCoords: Array.isArray(p.location?.coordinates) ? p.location.coordinates : null,
            createdAt: p.createdAt,
            updatedAt: p.updatedAt,
            rejectionReason: p.rejectionReason || '',
            isSold: Boolean(p.isSold),
            saleStatus: p.saleStatus || (p.isSold ? 'sold' : 'available'),
          };
        });
        setProperties(mappedProps);
      }
    } catch (err) {
      console.error('Error fetching inventory:', err);
    } finally {
      setIsLoadingProjects(false);
      setIsLoadingProperties(false);
    }
  }, []);

  const refreshAllData = useCallback(async () => {
    setIsRefreshing(true);
    await Promise.all([fetchBuilders(), fetchInventory()]);
    lastSyncTimestampRef.current = Date.now();
    setLastSyncTime('Just now');
    setIsRefreshing(false);
    showToast('Inventory & builder records synchronized!', 'info');
  }, [fetchBuilders, fetchInventory]);

  useEffect(() => {
    fetchBuilders();
    fetchInventory();

    const interval = setInterval(() => {
      const diffSecs = Math.floor((Date.now() - lastSyncTimestampRef.current) / 1000);
      if (diffSecs < 60) setLastSyncTime('Just now');
      else setLastSyncTime(`${Math.floor(diffSecs / 60)}m ago`);
    }, 30000);

    return () => clearInterval(interval);
  }, [fetchBuilders, fetchInventory]);

  // ── 08. Counts & Computed Metrics ─────────────────────────────────────────
  const builderCounts = useMemo(() => {
    const total = builders.length;
    const pending = builders.filter(b => b.status === 'Pending').length;
    const approved = builders.filter(b => b.status === 'Approved').length;
    const suspended = builders.filter(b => b.status === 'Suspended' || b.status === 'Rejected').length;
    return { total, pending, approved, suspended };
  }, [builders]);

  const allBuilderProperties = useMemo(() => {
    const builderIds = new Set(builders.map(b => String(b._id)));
    const builderNames = new Set(builders.map(b => String(b.companyName || b.name || '').trim().toLowerCase()).filter(Boolean));

    return properties.filter((p) => {
      if (p.developerId && builderIds.has(String(p.developerId))) return true;
      if (p.builder && builderNames.has(String(p.builder).trim().toLowerCase())) return true;
      const role = String(p.userRole || p.postedByRole || '').toLowerCase();
      if (role.includes('builder') || role.includes('developer')) return true;
      const listingAs = String(p.listingAs || '').toLowerCase();
      if (listingAs.includes('builder') || listingAs.includes('developer')) return true;
      return false;
    });
  }, [properties, builders]);

  const allInventoryItems = useMemo(() => {
    return [...projects, ...allBuilderProperties];
  }, [projects, allBuilderProperties]);

  const getBuilderListings = useCallback((builder) => {
    if (!builder) return { properties: [], projects: [], all: [] };
    const bId = String(builder._id || '');
    const bName = String(builder.companyName || builder.name || '').trim().toLowerCase();
    const bEmail = String(builder.email || '').trim().toLowerCase();

    // 1. Projects matching this builder
    const matchedProjects = projects.filter((pj) => {
      const pjDevId = String(pj.developerId || '');
      if (pjDevId && pjDevId === bId) return true;
      if (pj.developerEmail && bEmail && pj.developerEmail.toLowerCase() === bEmail) return true;
      if (pj.builder && bName && pj.builder.toLowerCase() === bName) return true;
      return false;
    });

    // 2. Properties matching this builder
    const matchedProperties = properties.filter((pr) => {
      const prOwnerId = String(pr.developerId || '');
      if (prOwnerId && prOwnerId === bId) return true;
      if (pr.developerEmail && bEmail && pr.developerEmail.toLowerCase() === bEmail) return true;
      if (pr.builder && bName && pr.builder.toLowerCase() === bName) return true;
      return false;
    });

    return {
      properties: matchedProperties,
      projects: matchedProjects,
      all: [...matchedProjects, ...matchedProperties],
    };
  }, [projects, properties]);

  const selectedBuilderListings = useMemo(() => {
    return getBuilderListings(selectedBuilder);
  }, [selectedBuilder, getBuilderListings]);

  const displayedDrawerListings = useMemo(() => {
    if (!selectedBuilderListings) return [];
    if (drawerInventoryType === 'PROJECTS') return selectedBuilderListings.projects;
    if (drawerInventoryType === 'PROPERTIES') return selectedBuilderListings.properties;
    return selectedBuilderListings.all;
  }, [selectedBuilderListings, drawerInventoryType]);

  const projectCounts = useMemo(() => {
    const total = allInventoryItems.length;
    const pending = allInventoryItems.filter(p => p.status === 'Draft' || p.status === 'Pending' || p.approvalStatus === 'pending').length;
    const approved = allInventoryItems.filter(p => p.status === 'Published' || p.status === 'Approved' || p.approvalStatus === 'approved').length;
    const suspended = allInventoryItems.filter(p => p.status === 'Archived' || p.status === 'Suspended' || p.status === 'Rejected' || p.approvalStatus === 'rejected').length;
    return { total, pending, approved, suspended };
  }, [allInventoryItems]);

  const currentCounts = activeTab === 'builders' ? builderCounts : projectCounts;

  // ── 09. Sliding Status Tabs Specification (BADGES_UI_DESIGN_SYSTEM.md Tokens) ─
  const statusTabs = useMemo(() => {
    if (activeTab === 'builders') {
      return [
        {
          key: 'All',
          label: 'All Builders',
          count: builderCounts.total,
          icon: Building2,
          activeBg: 'bg-[#ffc5bb] dark:bg-[#4f160e]',
          activeText: 'text-[#992211] dark:text-[#ff9b8a]',
          activeCountBg: 'bg-[#992211]/15 text-[#992211] dark:bg-[#ff9b8a]/25 dark:text-[#ff9b8a]'
        },
        {
          key: 'Pending',
          label: 'Needs Audit',
          count: builderCounts.pending,
          icon: Clock,
          activeBg: 'bg-[#fef08a] dark:bg-[#4d3209]',
          activeText: 'text-[#78350f] dark:text-[#fef08a]',
          activeCountBg: 'bg-[#78350f]/15 text-[#78350f] dark:bg-[#fef08a]/25 dark:text-[#fef08a]'
        },
        {
          key: 'Approved',
          label: 'RERA Verified & Live',
          count: builderCounts.approved,
          icon: CheckCircle2,
          activeBg: 'bg-[#52c99b] dark:bg-[#1a4a38]',
          activeText: 'text-[#064e3b] dark:text-[#6ee7b7]',
          activeCountBg: 'bg-[#064e3b]/15 text-[#064e3b] dark:bg-[#6ee7b7]/25 dark:text-[#6ee7b7]'
        },
        {
          key: 'Suspended',
          label: 'Suspended / Rejected',
          count: builderCounts.suspended,
          icon: XCircle,
          activeBg: 'bg-[#fca5a5] dark:bg-[#521722]',
          activeText: 'text-[#701a2b] dark:text-[#fda4af]',
          activeCountBg: 'bg-[#701a2b]/15 text-[#701a2b] dark:bg-[#fda4af]/25 dark:text-[#fda4af]'
        }
      ];
    }
    return [
      {
        key: 'All',
        label: 'All Projects',
        count: projectCounts.total,
        icon: Layers,
        activeBg: 'bg-[#ffc5bb] dark:bg-[#4f160e]',
        activeText: 'text-[#992211] dark:text-[#ff9b8a]',
        activeCountBg: 'bg-[#992211]/15 text-[#992211] dark:bg-[#ff9b8a]/25 dark:text-[#ff9b8a]'
      },
      {
        key: 'Pending',
        label: 'Draft / In Audit',
        count: projectCounts.pending,
        icon: Clock,
        activeBg: 'bg-[#fef08a] dark:bg-[#4d3209]',
        activeText: 'text-[#78350f] dark:text-[#fef08a]',
        activeCountBg: 'bg-[#78350f]/15 text-[#78350f] dark:bg-[#fef08a]/25 dark:text-[#fef08a]'
      },
      {
        key: 'Approved',
        label: 'Published Live',
        count: projectCounts.approved,
        icon: CheckCircle2,
        activeBg: 'bg-[#52c99b] dark:bg-[#1a4a38]',
        activeText: 'text-[#064e3b] dark:text-[#6ee7b7]',
        activeCountBg: 'bg-[#064e3b]/15 text-[#064e3b] dark:bg-[#6ee7b7]/25 dark:text-[#6ee7b7]'
      },
      {
        key: 'Suspended',
        label: 'Archived',
        count: projectCounts.suspended,
        icon: XCircle,
        activeBg: 'bg-[#fca5a5] dark:bg-[#521722]',
        activeText: 'text-[#701a2b] dark:text-[#fda4af]',
        activeCountBg: 'bg-[#701a2b]/15 text-[#701a2b] dark:bg-[#fda4af]/25 dark:text-[#fda4af]'
      }
    ];
  }, [activeTab, builderCounts, projectCounts]);

  const activeStatusTab = useMemo(() => {
    return statusTabs.find(t => t.key === statusFilter) || statusTabs[0];
  }, [statusTabs, statusFilter]);

  // ── 10. Geometry Calculators for Sliding Switch Indicators ─────────────────
  useEffect(() => {
    const updateModuleIndicator = () => {
      const el = moduleTabRefs.current[activeTab];
      if (el) {
        setModuleIndicatorStyle({
          left: el.offsetLeft,
          width: el.offsetWidth,
          opacity: 1
        });
      }
    };
    updateModuleIndicator();
    window.addEventListener('resize', updateModuleIndicator);
    const t = setTimeout(updateModuleIndicator, 50);
    return () => {
      window.removeEventListener('resize', updateModuleIndicator);
      clearTimeout(t);
    };
  }, [activeTab, builders.length, allInventoryItems.length]);

  useEffect(() => {
    const updateStatusIndicator = () => {
      const el = statusTabRefs.current[statusFilter];
      if (el) {
        setStatusIndicatorStyle({
          left: el.offsetLeft,
          width: el.offsetWidth,
          opacity: 1
        });
      }
    };
    updateStatusIndicator();
    window.addEventListener('resize', updateStatusIndicator);
    const t = setTimeout(updateStatusIndicator, 50);
    return () => {
      window.removeEventListener('resize', updateStatusIndicator);
      clearTimeout(t);
    };
  }, [statusFilter, statusTabs, activeTab]);

  useEffect(() => {
    const updateViewIndicator = () => {
      const el = viewModeRefs.current[viewMode];
      if (el) {
        setViewModeIndicatorStyle({
          left: el.offsetLeft,
          width: el.offsetWidth,
          opacity: 1
        });
      }
    };
    updateViewIndicator();
    window.addEventListener('resize', updateViewIndicator);
    const t = setTimeout(updateViewIndicator, 50);
    return () => {
      window.removeEventListener('resize', updateViewIndicator);
      clearTimeout(t);
    };
  }, [viewMode]);

  // ── 11. Filtering Logic ───────────────────────────────────────────────────
  const filteredBuilders = useMemo(() => {
    return builders.filter((b) => {
      if (statusFilter !== 'All') {
        if (statusFilter === 'Suspended') {
          if (b.status !== 'Suspended' && b.status !== 'Rejected') return false;
        } else if (b.status !== statusFilter) {
          return false;
        }
      }

      if (secondaryFilter !== 'ALL') {
        if (secondaryFilter === 'RERA_DOC' && !b.hasReraDoc) return false;
        if (secondaryFilter === 'ISO' && !b.isIsoCertified) return false;
        if (secondaryFilter === 'HIGH_TRUST' && b.trust < 80) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          b.name?.toLowerCase().includes(q) ||
          b.rera?.toLowerCase().includes(q) ||
          b.user?.toLowerCase().includes(q) ||
          b.id?.toLowerCase().includes(q) ||
          b.cityOfOperation?.toLowerCase().includes(q) ||
          b.gstin?.toLowerCase().includes(q) ||
          b.applicantName?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [builders, statusFilter, secondaryFilter, searchQuery]);

  const filteredProjects = useMemo(() => {
    return allInventoryItems.filter((p) => {
      // Filter by inventory type (All | Projects | Properties)
      if (inventoryTypeFilter === 'PROJECTS' && p.itemType !== 'project') return false;
      if (inventoryTypeFilter === 'PROPERTIES' && p.itemType !== 'property') return false;

      // Filter by selected builder
      if (selectedBuilderFilter !== 'ALL') {
        const targetBuilder = builders.find(b => String(b._id) === String(selectedBuilderFilter));
        if (targetBuilder) {
          const bId = String(targetBuilder._id);
          const bName = String(targetBuilder.companyName || targetBuilder.name || '').trim().toLowerCase();
          const matchId = String(p.developerId || '') === bId;
          const matchName = String(p.builder || '').trim().toLowerCase() === bName;
          if (!matchId && !matchName) return false;
        }
      }

      if (statusFilter !== 'All') {
        if (statusFilter === 'Pending' && p.status !== 'Draft' && p.status !== 'Pending' && p.approvalStatus !== 'pending') return false;
        if (statusFilter === 'Approved' && p.status !== 'Published' && p.status !== 'Approved' && p.approvalStatus !== 'approved') return false;
        if (statusFilter === 'Suspended' && p.status !== 'Archived' && p.status !== 'Suspended' && p.status !== 'Rejected' && p.approvalStatus !== 'rejected') return false;
      }

      if (secondaryFilter !== 'ALL') {
        if (secondaryFilter === 'RESIDENTIAL' && !p.category?.toLowerCase().includes('res')) return false;
        if (secondaryFilter === 'COMMERCIAL' && !p.category?.toLowerCase().includes('comm')) return false;
        if (secondaryFilter === 'READY' && !p.stage?.toLowerCase().includes('ready')) return false;
        if (secondaryFilter === 'UNDER_CONST' && !p.stage?.toLowerCase().includes('under')) return false;
        if (secondaryFilter === 'NEW_LAUNCH' && !p.stage?.toLowerCase().includes('launch')) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        return (
          p.title?.toLowerCase().includes(q) ||
          p.builder?.toLowerCase().includes(q) ||
          p.location?.toLowerCase().includes(q) ||
          p.id?.toLowerCase().includes(q) ||
          p.reraNumber?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [allInventoryItems, inventoryTypeFilter, selectedBuilderFilter, builders, statusFilter, secondaryFilter, searchQuery]);

  // ── 12. Actions (Builder & Project Statuses) ───────────────────────────────
  const updateBuilderStatus = async (builder, newStatus, reason = '') => {
    if (!builder) return;
    setIsSubmittingAction(true);
    try {
      const bodyStatus = newStatus === 'Approved' ? 'approved' : 'rejected';
      const response = await API.patch(`/admin/users/${builder._id}/verify-developer`, {
        builderVerificationStatus: bodyStatus,
        rejectReason: reason || (newStatus === 'Approved' ? 'Verified and Approved by Admin' : selectedRejectReason)
      });
      const data = response.data;
      if (data?.status === 'success') {
        setBuilders(prev =>
          prev.map(b => b._id === builder._id ? {
            ...b,
            status: newStatus,
            builderVerificationStatus: bodyStatus,
            isLive: Boolean(data?.data?.user?.isLive),
            trust: newStatus === 'Approved' ? 95 : 35
          } : b)
        );

        if (selectedBuilder?._id === builder._id) {
          setSelectedBuilder(prev => ({
            ...prev,
            status: newStatus,
            builderVerificationStatus: bodyStatus,
            isLive: Boolean(data?.data?.user?.isLive),
            trust: newStatus === 'Approved' ? 95 : 35
          }));
        }

        setRejectPrompt(null);
        setCustomRejectNote('');
        showToast(
          newStatus === 'Approved'
            ? `🎉 Builder "${builder.companyName}" verified & authorized successfully! (Screen: OFF - grant permission to show on app screen).`
            : `Builder application updated to ${newStatus}.`,
          newStatus === 'Approved' ? 'success' : 'info'
        );
      } else {
        showToast(data?.message || 'Failed to update builder verification.', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast(err?.response?.data?.message || 'Connection error updating builder status.', 'error');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  // ── 📱 Toggle Developer App Screen Visibility (Live / Off-Screen) ──
  const handleToggleDeveloperLive = async (builder, e) => {
    if (e) e.stopPropagation();
    if (!builder) return;
    if (builder.status !== 'Approved') {
      showToast('Developer must be Approved before granting permission to show on the mobile app screen.', 'error');
      return;
    }

    setTogglingLiveId(builder._id);
    try {
      const res = await API.patch(`/admin/users/${builder._id}/toggle-live`);
      if (res.data?.status === 'success') {
        const nextState = Boolean(res.data?.data?.isLive);
        showToast(
          nextState
            ? `Permission granted: ${builder.companyName || builder.name} is now LIVE on the mobile app screen! 🚀`
            : `Permission revoked: ${builder.companyName || builder.name} hidden from the mobile app screen.`,
          nextState ? 'success' : 'info'
        );

        setBuilders((prev) =>
          prev.map((b) => (b._id === builder._id ? { ...b, isLive: nextState } : b))
        );
        if (selectedBuilder?._id === builder._id) {
          setSelectedBuilder((prev) => ({ ...prev, isLive: nextState }));
        }
      } else {
        showToast(res.data?.message || 'Failed to toggle app screen visibility.', 'error');
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to toggle mobile app screen visibility.', 'error');
    } finally {
      setTogglingLiveId(null);
    }
  };

  // ── 🔢 Update Developer Display Priority / Rank (Auto-Shift & Exchange Enabled) ──
  const handleSavePriority = async (builder, newPriority, inputEl = null) => {
    if (!builder) return;
    const priorityVal = Math.max(0, parseInt(newPriority, 10) || 0);

    // If unchanged, do nothing
    if (priorityVal === (builder.priority || 0)) return;

    setSavingPriorityId(builder._id);
    try {
      const res = await API.patch(`/admin/users/${builder._id}/priority`, { priority: priorityVal });
      if (res.data?.status === 'success') {
        showToast(res.data?.message || `Priority rank updated to #${priorityVal}! 🎯`, 'success');
        // Refresh all builders so that auto-shift (+1) or priority exchange updates across the entire table
        await fetchBuilders();
      } else {
        showToast(res.data?.message || 'Failed to update priority.', 'error');
        if (inputEl) inputEl.value = builder.priority || 0;
      }
    } catch (err) {
      const errMsg = err?.response?.data?.message || 'Error updating priority rank on server.';
      showToast(errMsg, 'error');
      if (inputEl) inputEl.value = builder.priority || 0;
    } finally {
      setSavingPriorityId(null);
    }
  };

  const deleteBuilder = async (builder) => {
    if (!builder) return;
    setIsSubmittingAction(true);
    try {
      await API.delete(`/admin/users/${builder._id}`);
      setBuilders(prev => prev.filter(b => b._id !== builder._id));
      setSelectedBuilder(null);
      setDeleteConfirm(null);
      showToast('Builder account deactivated successfully.', 'info');
    } catch (err) {
      console.error(err);
      showToast(err?.response?.data?.message || 'Error deleting builder account.', 'error');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const updateProjectStatus = async (project, newStatus, reason = '') => {
    if (!project) return;
    setIsSubmittingAction(true);
    try {
      let apiStatus = 'pending';
      if (newStatus === 'Published' || newStatus === 'Approved') apiStatus = 'approved';
      else if (newStatus === 'Archived' || newStatus === 'Rejected') apiStatus = 'rejected';

      const response = await API.patch(`/admin/projects/${project._id}/status`, {
        approvalStatus: apiStatus,
        rejectionReason: reason || (newStatus === 'Published' ? 'Approved & Published by Admin' : selectedRejectReason)
      });
      const data = response.data;
      if (data?.status === 'success') {
        setProjects(prev =>
          prev.map(p => p._id === project._id ? { ...p, status: newStatus, approvalStatus: apiStatus } : p)
        );

        if (selectedProject?._id === project._id) {
          setSelectedProject(prev => ({ ...prev, status: newStatus, approvalStatus: apiStatus }));
        }

        setRejectPrompt(null);
        setCustomRejectNote('');
        showToast(`Project status updated to ${newStatus}.`, 'success');
      } else {
        showToast(data?.message || 'Failed to update project status.', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast(err?.response?.data?.message || 'Connection error updating project status.', 'error');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const toggleProjectSoldStatus = async (project, targetSold) => {
    if (!project) return;
    setIsSubmittingAction(true);
    try {
      const response = await API.patch(`/admin/projects/${project._id}/toggle-sold`, {
        isSold: targetSold,
        notes: targetSold ? 'Project marked as Sold Out by Admin' : 'Project relisted as Available by Admin'
      });
      if (response.data?.status === 'success') {
        const newStatus = targetSold ? 'Sold' : 'Published';
        setProjects(prev =>
          prev.map(p => p._id === project._id ? { ...p, status: newStatus, isSold: targetSold, saleStatus: targetSold ? 'sold' : 'available' } : p)
        );
        if (selectedProject?._id === project._id) {
          setSelectedProject(prev => ({ ...prev, status: newStatus, isSold: targetSold, saleStatus: targetSold ? 'sold' : 'available' }));
        }
        showToast(targetSold ? `Project "${project.projectName || project.name || project.title}" marked as Sold Out!` : `Project relisted as Available!`, 'success');
      } else {
        showToast(response.data?.message || 'Failed to update sold status.', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast(err?.response?.data?.message || 'Error updating project sale status.', 'error');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const deleteProject = async (project) => {
    if (!project) return;
    setIsSubmittingAction(true);
    try {
      await API.delete(`/admin/projects/${project._id}`);
      setProjects(prev => prev.filter(p => p._id !== project._id));
      setSelectedProject(null);
      setDeleteConfirm(null);
      showToast('Project deleted successfully.', 'info');
    } catch (err) {
      console.error(err);
      showToast(err?.response?.data?.message || 'Error connecting to server.', 'error');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  // ── 13. Investment Score Form Handlers ────────────────────────────────────
  const openScoreModal = (project) => {
    const cur = project.investmentScore?.metrics || {};
    setScoreForm({
      connectivity: cur.connectivity ?? 9.0,
      rentalPotential: cur.rentalPotential ?? 8.5,
      growthPotential: cur.growthPotential ?? 9.0,
      familyLiving: cur.familyLiving ?? 8.8,
      futureDemand: cur.futureDemand ?? 9.0,
    });
    setEditingScoreProject(project);
  };

  const computedOverall = useMemo(() => {
    const vals = [
      Number(scoreForm.connectivity) || 0,
      Number(scoreForm.rentalPotential) || 0,
      Number(scoreForm.growthPotential) || 0,
      Number(scoreForm.familyLiving) || 0,
      Number(scoreForm.futureDemand) || 0,
    ];
    const sum = vals.reduce((a, b) => a + b, 0);
    return Math.round((sum / vals.length) * 10) / 10;
  }, [scoreForm]);

  const computedGrade = useMemo(() => {
    if (computedOverall >= 8.5) return 'Excellent';
    if (computedOverall >= 7.0) return 'Very Good';
    if (computedOverall >= 5.5) return 'Good';
    return 'Average';
  }, [computedOverall]);

  const handleSaveScore = async () => {
    if (!editingScoreProject) return;
    setIsSavingScore(true);
    try {
      const payload = {
        connectivity: Number(scoreForm.connectivity),
        rentalPotential: Number(scoreForm.rentalPotential),
        growthPotential: Number(scoreForm.growthPotential),
        familyLiving: Number(scoreForm.familyLiving),
        futureDemand: Number(scoreForm.futureDemand),
      };
      const res = await API.put(`/admin/projects/${editingScoreProject._id}/investment-score`, payload);
      if (res.data?.status === 'success') {
        showToast('Project investment score updated successfully!', 'success');
        fetchProjects();
        if (selectedProject?._id === editingScoreProject._id) {
          setSelectedProject(prev => ({
            ...prev,
            investmentScore: res.data.data.investmentScore,
            score: res.data.data.investmentScore.overall,
          }));
        }
        setEditingScoreProject(null);
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to update investment score.', 'error');
    } finally {
      setIsSavingScore(false);
    }
  };

  // ── 14. Document & Lightbox Trigger ───────────────────────────────────────
  const openDocumentPreview = (url, title = 'Document Preview', type = 'image') => {
    if (!url) {
      showToast('Document not uploaded by builder.', 'error');
      return;
    }
    setZoomLevel(1);
    setRotation(0);
    setLightboxDoc({ url, title, type });
  };

  const handleOpenListing = (item) => {
    if (!item) return;
    const targetId = item._id || item.id;
    const query = item.title || (item.id ? item.id.replace('#', '') : '');
    const pipeline = item.itemType === 'project' ? 'projects' : 'properties';
    navigate(`/admin/verification?id=${encodeURIComponent(targetId)}&search=${encodeURIComponent(query)}&pipeline=${pipeline}`);
  };

  // ── 14.5 Add Builder 3-Step Modal Handlers (Mirrors Mobile App Flow) ───────
  const revokeBuilderPreviews = (formState) => {
    ['reraCertificatePreview', 'panCardPreview', 'companyLogoPreview'].forEach((key) => {
      if (formState?.[key]?.startsWith('blob:')) {
        URL.revokeObjectURL(formState[key]);
      }
    });
  };

  const openAddBuilderModal = () => {
    revokeBuilderPreviews(addBuilderForm);
    setEditingBuilderId(null);
    setAddBuilderForm({ ...INITIAL_ADD_BUILDER_FORM });
    setAddBuilderStep(1);
    setIsAddBuilderOpen(true);
  };

  const openEditBuilderModal = (builder) => {
    if (!builder) return;
    revokeBuilderPreviews(addBuilderForm);
    setEditingBuilderId(builder._id);
    setAddBuilderForm({
      name: builder.applicantName || builder.name || '',
      phone: builder.rawPhone || (builder.phone !== 'N/A' ? builder.phone : '') || '',
      email: builder.rawEmail || (builder.email !== 'N/A' ? builder.email : '') || '',
      companyName: builder.companyName || builder.name || '',
      reraNumber: builder.rawReraNumber || (builder.rera !== 'Pending Check' ? builder.rera : '') || '',
      gstNumber: builder.rawGstNumber || (builder.gstin !== 'Pending Submission' ? builder.gstin : '') || '',
      yearsInBusiness: YEARS_IN_BUSINESS_OPTIONS.includes(builder.rawYearsInBusiness)
        ? builder.rawYearsInBusiness
        : '5-10 yrs',
      cityOfOperation: builder.cityOfOperation || '',
      reraCertificateFile: null,
      reraCertificatePreview: builder.builderDocs?.reraCertificate || '',
      panCardFile: null,
      panCardPreview: builder.builderDocs?.panCard || '',
      companyLogoFile: null,
      companyLogoPreview: builder.builderDocs?.companyLogo || '',
      unitsDelivered: builder.rawUnitsDelivered ?? String(builder.delivered ?? '0'),
      bio: builder.bio || '',
      isIsoCertified: Boolean(builder.isIsoCertified),
      builderVerificationStatus:
        builder.builderVerificationStatus === 'pending'
          ? 'pending'
          : (builder.builderVerificationStatus === 'rejected' ? 'rejected' : 'approved'),
      adminNote: builder.adminNote || '',
    });
    setAddBuilderStep(1);
    setIsAddBuilderOpen(true);
  };

  const closeAddBuilderModal = () => {
    if (isCreatingBuilder) return;
    revokeBuilderPreviews(addBuilderForm);
    setEditingBuilderId(null);
    setAddBuilderForm({ ...INITIAL_ADD_BUILDER_FORM });
    setIsAddBuilderOpen(false);
    setAddBuilderStep(1);
  };

  const handleBuilderDocSelect = (fieldKey, file) => {
    if (!file) return;
    const previewKey = `${fieldKey}Preview`;
    const fileKey = `${fieldKey}File`;
    if (addBuilderForm[previewKey]?.startsWith('blob:')) {
      URL.revokeObjectURL(addBuilderForm[previewKey]);
    }
    const isImage = file.type?.startsWith('image/');
    const previewUrl = isImage ? URL.createObjectURL(file) : file.name;
    setAddBuilderForm((prev) => ({
      ...prev,
      [fileKey]: file,
      [previewKey]: previewUrl,
    }));
  };

  const clearBuilderDoc = (fieldKey) => {
    const previewKey = `${fieldKey}Preview`;
    const fileKey = `${fieldKey}File`;
    if (addBuilderForm[previewKey]?.startsWith('blob:')) {
      URL.revokeObjectURL(addBuilderForm[previewKey]);
    }
    setAddBuilderForm((prev) => ({
      ...prev,
      [fileKey]: null,
      [previewKey]: '',
    }));
  };

  const validateBuilderStep = (step) => {
    if (step === 1) {
      if (!addBuilderForm.name.trim()) {
        showToast('Please enter applicant / contact person name.', 'error');
        return false;
      }
      const digits = addBuilderForm.phone.replace(/\D/g, '');
      if (digits.length < 10) {
        showToast('Please enter a valid 10-digit mobile number.', 'error');
        return false;
      }
      if (addBuilderForm.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addBuilderForm.email.trim())) {
        showToast('Please enter a valid email address.', 'error');
        return false;
      }
      if (!addBuilderForm.companyName.trim()) {
        showToast('Please enter registered company / builder name.', 'error');
        return false;
      }
      if (!addBuilderForm.reraNumber.trim()) {
        showToast('Please enter company RERA registration number.', 'error');
        return false;
      }
      if (!addBuilderForm.cityOfOperation.trim()) {
        showToast('Please enter city of operation.', 'error');
        return false;
      }
    }

    if (step === 2) {
      if (!addBuilderForm.reraCertificateFile && !addBuilderForm.reraCertificatePreview) {
        showToast('RERA Certificate document is mandatory.', 'error');
        return false;
      }
      if (!addBuilderForm.panCardFile && !addBuilderForm.panCardPreview) {
        showToast('Company / Developer PAN Card document is mandatory.', 'error');
        return false;
      }
    }

    return true;
  };

  const handleNextBuilderStep = () => {
    if (!validateBuilderStep(addBuilderStep)) return;
    setAddBuilderStep((prev) => Math.min(3, prev + 1));
  };

  const handleCreateBuilderSubmit = async (e) => {
    e.preventDefault();
    if (addBuilderStep < 3) {
      handleNextBuilderStep();
      return;
    }
    if (!validateBuilderStep(1) || !validateBuilderStep(2)) return;

    setIsCreatingBuilder(true);
    try {
      const formData = new FormData();
      formData.append('name', addBuilderForm.name.trim());
      formData.append('phone', addBuilderForm.phone.trim());
      formData.append('email', addBuilderForm.email.trim());
      formData.append('companyName', addBuilderForm.companyName.trim());
      formData.append('reraNumber', addBuilderForm.reraNumber.trim());
      formData.append('gstNumber', addBuilderForm.gstNumber.trim().toUpperCase());
      if (addBuilderForm.yearsInBusiness) {
        formData.append('yearsInBusiness', addBuilderForm.yearsInBusiness);
      }
      formData.append('cityOfOperation', addBuilderForm.cityOfOperation.trim());
      formData.append('unitsDelivered', (addBuilderForm.unitsDelivered || '0').trim() || '0');
      formData.append('bio', addBuilderForm.bio.trim());
      formData.append('isIsoCertified', String(Boolean(addBuilderForm.isIsoCertified)));
      formData.append('builderVerificationStatus', addBuilderForm.builderVerificationStatus || 'approved');
      formData.append('isLive', String(addBuilderForm.builderVerificationStatus === 'approved'));
      formData.append('adminNote', addBuilderForm.adminNote.trim());

      // Mandatory & optional verification documents (File upload OR preserved existing URL in Edit Mode)
      if (addBuilderForm.reraCertificateFile) {
        formData.append('reraCertificate', addBuilderForm.reraCertificateFile);
      } else {
        formData.append('reraCertificate', addBuilderForm.reraCertificatePreview || '');
      }

      if (addBuilderForm.panCardFile) {
        formData.append('panCard', addBuilderForm.panCardFile);
      } else {
        formData.append('panCard', addBuilderForm.panCardPreview || '');
      }

      if (addBuilderForm.companyLogoFile) {
        formData.append('companyLogo', addBuilderForm.companyLogoFile);
      } else if (editingBuilderId) {
        formData.append('companyLogo', addBuilderForm.companyLogoPreview || '');
      }

      const isEditMode = Boolean(editingBuilderId);
      const endpoint = isEditMode
        ? `/admin/users/builders/${editingBuilderId}`
        : '/admin/users/builders';

      const res = isEditMode
        ? await API.patch(endpoint, formData, { headers: { 'Content-Type': 'multipart/form-data' } })
        : await API.post(endpoint, formData, { headers: { 'Content-Type': 'multipart/form-data' } });

      if (res.data?.status === 'success') {
        const isLiveApproved = addBuilderForm.builderVerificationStatus === 'approved';
        showToast(
          res.data.message ||
            (isEditMode
              ? `${addBuilderForm.companyName.trim()} updated successfully!`
              : isLiveApproved
                ? `${addBuilderForm.companyName.trim()} added, verified & published live!`
                : `${addBuilderForm.companyName.trim()} added to pending audit queue!`),
          'success'
        );
        revokeBuilderPreviews(addBuilderForm);
        setEditingBuilderId(null);
        setAddBuilderForm({ ...INITIAL_ADD_BUILDER_FORM });
        setIsAddBuilderOpen(false);
        setAddBuilderStep(1);
        if (!isEditMode) {
          setActiveTab('builders');
          setStatusFilter('All');
        }
        await fetchBuilders();
        if (isEditMode && selectedBuilder?._id === editingBuilderId && res.data?.data?.user) {
          const u = res.data.data.user;
          setSelectedBuilder((prev) =>
            prev
              ? {
                  ...prev,
                  name: u.companyName || u.name,
                  companyName: u.companyName || u.name,
                  applicantName: u.name,
                  rera: u.reraNumber || 'Pending Check',
                  rawReraNumber: u.reraNumber || '',
                  gstin: u.gstNumber || 'Pending Submission',
                  rawGstNumber: u.gstNumber || '',
                  email: u.email || 'N/A',
                  rawEmail: u.email || '',
                  phone: u.phone || 'N/A',
                  rawPhone: u.phone || '',
                  cityOfOperation: u.cityOfOperation || prev.cityOfOperation,
                  bio: u.bio || '',
                  isIsoCertified: Boolean(u.isIsoCertified),
                  isLive: Boolean(u.isLive),
                  builderVerificationStatus: u.builderVerificationStatus,
                  status: u.builderVerificationStatus === 'approved' ? 'Approved' : u.builderVerificationStatus === 'rejected' ? 'Rejected' : 'Pending',
                  adminNote: u.adminNote || '',
                  builderDocs: {
                    reraCertificate: getDocumentUrl(u.builderDocs?.reraCertificate),
                    panCard: getDocumentUrl(u.builderDocs?.panCard),
                    companyLogo: getBuilderLogoUrl(u),
                  },
                  hasReraDoc: Boolean(getDocumentUrl(u.builderDocs?.reraCertificate)),
                  hasPanDoc: Boolean(getDocumentUrl(u.builderDocs?.panCard)),
                  hasLogoDoc: Boolean(getBuilderLogoUrl(u)),
                }
              : prev
          );
        }
        window.dispatchEvent(new CustomEvent('admin-data-sync'));
      } else {
        showToast(res.data?.message || `Failed to ${isEditMode ? 'update' : 'add'} builder.`, 'error');
      }
    } catch (err) {
      console.error('Save builder error:', err);
      showToast(err?.response?.data?.message || 'Error saving builder profile.', 'error');
    } finally {
      setIsCreatingBuilder(false);
    }
  };

  // ── 14.6 Edit Property / Project Handler (Uses 5-Step Mobile-Parity Wizard) ──
  const openEditInventoryModal = (item) => {
    if (!item) return;
    revokeListingPreviews(addListingForm.mediaFiles);

    const matchedBuilder =
      builders.find((b) => String(b._id) === String(item.developerId || '')) ||
      builders.find((b) => String(b.companyName || b.name || '').trim().toLowerCase() === String(item.builder || '').trim().toLowerCase()) ||
      builders[0] ||
      null;

    const mappedReras =
      Array.isArray(item.reraNumbers) && item.reraNumbers.length > 0
        ? item.reraNumbers.map((r, idx) =>
            typeof r === 'string'
              ? { name: `Phase ${idx + 1}`, reraNumber: r }
              : { name: r.name || `Phase ${idx + 1}`, reraNumber: r.reraNumber || '' }
          )
        : [{ name: 'Phase 1', reraNumber: item.reraNumber && item.reraNumber !== 'Pending' ? item.reraNumber : '' }];

    const mappedBhks =
      Array.isArray(item.bhkConfigurations) && item.bhkConfigurations.length > 0
        ? item.bhkConfigurations.map((b) => ({
            bhkType: b.bhkType || b.bhk || '',
            carpetArea: b.carpetArea !== undefined && b.carpetArea !== null ? String(b.carpetArea) : '',
            minPrice: b.minPrice !== undefined && b.minPrice !== null ? String(b.minPrice) : (b.price !== undefined && b.price !== null ? String(b.price) : ''),
            maxPrice: b.maxPrice !== undefined && b.maxPrice !== null ? String(b.maxPrice) : '',
            priceRangeText: b.priceRangeText || '',
            availableUnits: b.availableUnits !== undefined && b.availableUnits !== null ? String(b.availableUnits) : '',
            planFile: null,
            existingPlanImage: b.planImage || b.floorPlanUrl || b.floorPlan || '',
          }))
        : [];

    const mappedLandmarks =
      Array.isArray(item.nearbyLandmarks) && item.nearbyLandmarks.length > 0
        ? item.nearbyLandmarks.map((lm) => ({
            locationName: lm.locationName || lm.name || '',
            distance: lm.distance || '',
          }))
        : [{ locationName: '', distance: '' }];

    const coords = Array.isArray(item.locationCoords) && item.locationCoords.length >= 2 ? item.locationCoords : null;

    setEditingListingId(item._id);
    setAddListingForm({
      ...INITIAL_ADD_LISTING_FORM,
      developerId: matchedBuilder ? String(matchedBuilder._id) : '',
      itemType: item.itemType === 'property' ? 'property' : 'project',
      title: item.title || '',
      category: item.category || 'Residential',
      propertyType: item.propertyType || 'Apartment',
      listingFor: item.listingFor || 'Sale',
      projectStatus: item.stage || 'Under Construction',
      projectTagline: item.projectTagline || '',
      projectWebsite: item.projectWebsite || '',
      launchDate: item.launchDate || '',
      reraExpiryDate: item.reraExpiryDate || '',
      reraList: mappedReras,
      city: item.city && item.city !== 'India' ? item.city : '',
      locality: item.locality || '',
      state: item.state || '',
      fullAddress: item.fullAddress || '',
      pincode: item.pincode || '',
      latitude: coords ? String(coords[1] ?? '') : '',
      longitude: coords ? String(coords[0] ?? '') : '',
      possessionDate: item.possessionDate || '',
      loanApproved: Boolean(item.loanApproved),
      ocReceived: Boolean(item.ocReceived),
      ccReceived: Boolean(item.ccReceived),
      keyHandover: Boolean(item.keyHandover),
      totalUnits: item.totalUnits ? String(item.totalUnits) : '',
      openSpacePercentage: item.openSpacePercentage !== undefined && item.openSpacePercentage !== '' ? String(item.openSpacePercentage) : '',
      towers: item.towers !== undefined && item.towers !== '' ? String(item.towers) : '1',
      floors: item.floors !== undefined && item.floors !== '' ? String(item.floors) : '',
      price: item.price ? String(item.price) : '',
      bedrooms: item.bedrooms !== undefined && item.bedrooms !== '' ? String(item.bedrooms) : '',
      carpetArea: item.carpetArea !== undefined && item.carpetArea !== '' ? String(item.carpetArea) : '',
      builtUpArea: item.builtUpArea !== undefined && item.builtUpArea !== '' ? String(item.builtUpArea) : '',
      totalFloors: item.totalFloors || '',
      furnishing: item.furnishing || 'Unfurnished',
      facingDirection: item.facingDirection || '',
      parking: item.parking || '1 covered',
      bhkConfigurations: mappedBhks,
      allowInstallments: Boolean(item.allowInstallments),
      installmentDetails: {
        downPaymentPercentage: item.installmentDetails?.downPaymentPercentage !== undefined ? String(item.installmentDetails.downPaymentPercentage) : '20',
        downPaymentAmount: item.installmentDetails?.downPaymentAmount !== undefined ? String(item.installmentDetails.downPaymentAmount) : '',
        numberOfInstallments: item.installmentDetails?.numberOfInstallments !== undefined ? String(item.installmentDetails.numberOfInstallments) : '12',
        installmentFrequency: item.installmentDetails?.installmentFrequency || 'Monthly',
        interestRate: item.installmentDetails?.interestRate !== undefined ? String(item.installmentDetails.interestRate) : '0',
        termsAndConditions: item.installmentDetails?.termsAndConditions || '',
      },
      amenities: Array.isArray(item.amenities) ? item.amenities : [],
      customAmenityInput: '',
      nearbyLandmarks: mappedLandmarks,
      vastuCompliant: Boolean(item.vastuCompliant),
      description: item.description || '',
      mediaFiles: [],
      videoFiles: [],
      masterPlanFile: null,
      floorPlanFile: null,
      brochureFile: null,
      existingMediaUrls: Array.isArray(item.rawPhotos) ? item.rawPhotos : [],
      existingVideoUrls: Array.isArray(item.rawVideos) ? item.rawVideos : [],
      existingMasterPlanUrl: item.masterPlanUrl || '',
      existingFloorPlanUrl: item.floorPlanUrl || '',
      existingBrochureUrl: item.brochureUrl || '',
      approvalStatus: item.approvalStatus || 'approved',
      adminNote: item.adminNote || '',
    });
    setAddListingStep(1);
    setIsAddListingOpen(true);
  };

  // ── 14.7 Add / Edit Property & Project 5-Step Mobile-Parity Handlers ───────
  const revokeListingPreviews = (mediaList = []) => {
    mediaList.forEach((m) => {
      if (m?.preview && String(m.preview).startsWith('blob:')) {
        try {
          URL.revokeObjectURL(m.preview);
        } catch {
          // ignore
        }
      }
    });
  };

  const openAddListingModal = (builderObj = null, defaultType = 'project') => {
    const resolvedBuilder =
      builderObj ||
      (selectedBuilderFilter !== 'ALL'
        ? builders.find((b) => String(b._id) === String(selectedBuilderFilter))
        : null) ||
      builders[0] ||
      null;

    if (!resolvedBuilder) {
      showToast('Please add or select a builder first before creating a listing.', 'error');
      return;
    }

    revokeListingPreviews(addListingForm.mediaFiles);
    const defaultCity =
      resolvedBuilder.cityOfOperation && resolvedBuilder.cityOfOperation !== 'India'
        ? resolvedBuilder.cityOfOperation
        : '';
    const defaultRera =
      resolvedBuilder.rawReraNumber ||
      (resolvedBuilder.rera && resolvedBuilder.rera !== 'Pending Check' ? resolvedBuilder.rera : '');

    setEditingListingId(null);
    setAddListingForm({
      ...INITIAL_ADD_LISTING_FORM,
      developerId: String(resolvedBuilder._id),
      itemType: defaultType,
      city: defaultCity,
      reraList: [{ name: 'Phase 1', reraNumber: defaultRera }],
      bhkConfigurations: [],
      nearbyLandmarks: [{ locationName: '', distance: '' }],
      amenities: ['24x7 Security', 'Lift', 'Power Backup'],
      installmentDetails: { ...INITIAL_ADD_LISTING_FORM.installmentDetails },
      mediaFiles: [],
      videoFiles: [],
    });
    setAddListingStep(1);
    setIsAddListingOpen(true);
  };

  const closeAddListingModal = () => {
    if (isCreatingListing) return;
    revokeListingPreviews(addListingForm.mediaFiles);
    setEditingListingId(null);
    setIsAddListingOpen(false);
    setAddListingStep(1);
    setAddListingForm({ ...INITIAL_ADD_LISTING_FORM });
  };

  const handleAddListingFiles = (filesList) => {
    const incoming = Array.from(filesList || []).filter((f) => f && f.type?.startsWith('image/'));
    if (incoming.length === 0) return;

    setAddListingForm((prev) => {
      const remainingSlots = Math.max(0, 10 - prev.mediaFiles.length);
      const selected = incoming.slice(0, remainingSlots).map((file) => ({
        file,
        preview: URL.createObjectURL(file),
      }));
      if (incoming.length > remainingSlots) {
        showToast('Maximum 10 photos allowed per listing.', 'info');
      }
      return {
        ...prev,
        mediaFiles: [...prev.mediaFiles, ...selected],
      };
    });
  };

  const removeAddListingPhoto = (idx) => {
    setAddListingForm((prev) => {
      const target = prev.mediaFiles[idx];
      if (target?.preview && String(target.preview).startsWith('blob:')) {
        try {
          URL.revokeObjectURL(target.preview);
        } catch {
          // ignore
        }
      }
      return {
        ...prev,
        mediaFiles: prev.mediaFiles.filter((_, i) => i !== idx),
      };
    });
  };

  const handleAddListingVideos = (filesList) => {
    const incoming = Array.from(filesList || []).filter((f) => f && f.type?.startsWith('video/'));
    if (incoming.length === 0) return;
    setAddListingForm((prev) => {
      const remaining = Math.max(0, 3 - prev.videoFiles.length);
      const selected = incoming.slice(0, remaining).map((file) => ({
        file,
        name: file.name,
        size: file.size,
      }));
      if (incoming.length > remaining) {
        showToast('Maximum 3 walkthrough/short videos allowed.', 'info');
      }
      return { ...prev, videoFiles: [...prev.videoFiles, ...selected] };
    });
  };

  const validateAddListingStep = (step) => {
    const isProject = addListingForm.itemType === 'project';
    if (step === 1) {
      if (!addListingForm.developerId) {
        showToast('Please select a Builder for this listing.', 'error');
        return false;
      }
      if (!addListingForm.title.trim()) {
        showToast(`Please enter ${isProject ? 'Project Name' : 'Property Title'}.`, 'error');
        return false;
      }
      const validReras = (addListingForm.reraList || []).filter((r) => String(r.reraNumber || '').trim());
      if (isProject && validReras.length === 0) {
        showToast('At least one RERA Registration Number is required for Developer Projects.', 'error');
        return false;
      }
      if (!parseListingPin(addListingForm.latitude, addListingForm.longitude) || !hasCompleteListingAddress(addListingForm)) {
        showToast('Choose a location on Google Maps before continuing.', 'error');
        return false;
      }
    } else if (step === 2) {
      if (isProject && !editingListingId) {
        const totalUnits = Number(addListingForm.totalUnits);
        if (!Number.isFinite(totalUnits) || totalUnits <= 0) {
          showToast('Enter the total number of project units before continuing.', 'error');
          return false;
        }
        const configuredBhks = (addListingForm.bhkConfigurations || []).filter(
          (b) => String(b.bhkType || '').trim()
        );
        if (configuredBhks.length === 0) {
          showToast('Add at least one BHK configuration before continuing.', 'error');
          return false;
        }
        if (configuredBhks.some((b) => !Number.isFinite(Number(b.availableUnits)) || Number(b.availableUnits) <= 0)) {
          showToast('Enter the unit count for every BHK configuration before continuing.', 'error');
          return false;
        }
      } else if (!isProject) {
        const hasBasePrice = Number(addListingForm.price) > 0;
        const hasValidBhk = (addListingForm.bhkConfigurations || []).some(
          (b) => String(b.bhkType || '').trim() && Number(b.minPrice) > 0
        );
        if (!hasBasePrice && !hasValidBhk) {
          showToast('Enter a valid Property Price (₹) or at least one BHK configuration with price.', 'error');
          return false;
        }
      }
    }
    return true;
  };

  const handleNextListingStep = () => {
    if (!validateAddListingStep(addListingStep)) return;
    setAddListingStep((prev) => Math.min(5, prev + 1));
  };

  const toggleListingAmenity = (amenity) => {
    setAddListingForm((prev) => {
      const current = Array.isArray(prev.amenities) ? prev.amenities : [];
      const exists = current.includes(amenity);
      return {
        ...prev,
        amenities: exists ? current.filter((a) => a !== amenity) : [...current, amenity],
      };
    });
  };

  const handleAddCustomAmenity = () => {
    const val = (addListingForm.customAmenityInput || '').trim();
    if (!val) return;
    setAddListingForm((prev) => {
      const current = Array.isArray(prev.amenities) ? prev.amenities : [];
      if (current.includes(val)) return { ...prev, customAmenityInput: '' };
      return { ...prev, amenities: [...current, val], customAmenityInput: '' };
    });
  };

  const handleCreateListingSubmit = async (e) => {
    e.preventDefault();
    if (addListingStep < 5) {
      handleNextListingStep();
      return;
    }
    if (!validateAddListingStep(1) || !validateAddListingStep(2)) return;

    const targetBuilder = builders.find((b) => String(b._id) === String(addListingForm.developerId));
    const isProject = addListingForm.itemType === 'project';

    const cleanReras = (addListingForm.reraList || [])
      .map((r, idx) => ({
        name: String(r.name || `Phase ${idx + 1}`).trim(),
        reraNumber: String(r.reraNumber || '').trim(),
      }))
      .filter((r) => r.reraNumber);

    const cleanLandmarks = (addListingForm.nearbyLandmarks || [])
      .map((lm) => ({
        locationName: String(lm.locationName || '').trim(),
        distance: String(lm.distance || '').trim(),
      }))
      .filter((lm) => lm.locationName);

    setIsCreatingListing(true);
    try {
      const formData = new FormData();
      if (isProject) {
        formData.append('projectName', addListingForm.title.trim());
        formData.append('developer', addListingForm.developerId);
        formData.append('developerName', targetBuilder?.companyName || targetBuilder?.name || '');
        formData.append('projectType', addListingForm.category);
        formData.append('projectStatus', addListingForm.projectStatus);
        formData.append('projectTagline', addListingForm.projectTagline.trim());
        formData.append('projectWebsite', addListingForm.projectWebsite.trim());
        formData.append('launchDate', addListingForm.launchDate.trim());
        formData.append('reraExpiryDate', addListingForm.reraExpiryDate.trim());
        formData.append('reraNumbers', JSON.stringify(cleanReras));
        formData.append('reraProjectNumber', cleanReras[0]?.reraNumber || '');
        formData.append('city', addListingForm.city.trim());
        formData.append('state', addListingForm.state.trim());
        formData.append('locality', addListingForm.locality.trim());
        formData.append('fullAddress', addListingForm.fullAddress.trim());
        formData.append('pincode', addListingForm.pincode.trim());
        formData.append('latitude', addListingForm.latitude.trim());
        formData.append('longitude', addListingForm.longitude.trim());
        formData.append('possessionDate', addListingForm.possessionDate.trim() || 'Dec 2026');
        formData.append('loanApproved', String(Boolean(addListingForm.loanApproved)));
        formData.append('ocReceived', String(Boolean(addListingForm.ocReceived)));
        formData.append('ccReceived', String(Boolean(addListingForm.ccReceived)));
        formData.append('totalUnits', String(Number(addListingForm.totalUnits) || 0));
        formData.append('openSpacePercentage', String(Number(addListingForm.openSpacePercentage) || 0));
        formData.append('towers', String(Number(addListingForm.towers) || 1));
        if (addListingForm.floors.trim()) formData.append('floors', addListingForm.floors.trim());

        const cleanBhk = [];
        (addListingForm.bhkConfigurations || []).forEach((b) => {
          if (String(b.bhkType || '').trim()) {
            const idx = cleanBhk.length;
            cleanBhk.push({
              bhkType: String(b.bhkType).trim(),
              carpetArea: b.carpetArea !== '' ? Number(b.carpetArea) : undefined,
              minPrice: Number(b.minPrice) || 0,
              maxPrice: Number(b.maxPrice) || Number(b.minPrice) || 0,
              priceRangeText: String(b.priceRangeText || '').trim(),
              availableUnits: Number(b.availableUnits) || 0,
              planImage: b.existingPlanImage || null,
            });
            if (b.planFile) {
              formData.append(`bhkPlan_${idx}`, b.planFile);
            }
          }
        });
        formData.append('bhkConfigurations', JSON.stringify(cleanBhk));
        formData.append('amenities', JSON.stringify(addListingForm.amenities || []));
        formData.append('nearbyLandmarks', JSON.stringify(cleanLandmarks));
        formData.append('vastuCompliant', String(Boolean(addListingForm.vastuCompliant)));
        formData.append('description', addListingForm.description.trim());
        formData.append('shortDescription', addListingForm.description.trim());
        formData.append('approvalStatus', addListingForm.approvalStatus || 'approved');
        formData.append('adminNote', addListingForm.adminNote.trim());

        addListingForm.mediaFiles.forEach((m) => {
          if (m?.file) formData.append('projectPhotos', m.file);
        });
        addListingForm.videoFiles.forEach((v) => {
          if (v?.file) formData.append('projectVideos', v.file);
        });
        if (addListingForm.masterPlanFile) formData.append('masterPlan', addListingForm.masterPlanFile);
        if (addListingForm.floorPlanFile) formData.append('floorPlan', addListingForm.floorPlanFile);
        if (addListingForm.brochureFile) formData.append('brochure', addListingForm.brochureFile);
        if (editingListingId) {
          formData.append('existingPhotos', JSON.stringify(addListingForm.existingMediaUrls || []));
          formData.append('existingVideos', JSON.stringify(addListingForm.existingVideoUrls || []));
          if (!addListingForm.masterPlanFile) formData.append('masterPlanUrl', addListingForm.existingMasterPlanUrl || '');
          if (!addListingForm.floorPlanFile) formData.append('floorPlanUrl', addListingForm.existingFloorPlanUrl || '');
          if (!addListingForm.brochureFile) formData.append('brochureUrl', addListingForm.existingBrochureUrl || '');
        }
      } else {
        formData.append('owner', addListingForm.developerId);
        formData.append('title', addListingForm.title.trim());
        formData.append('category', addListingForm.category === 'Commercial' ? 'Commercial' : 'Residential');
        formData.append('propertyType', addListingForm.propertyType || 'Apartment');
        formData.append('listingFor', addListingForm.listingFor || 'Sale');
        formData.append('reraNumbers', JSON.stringify(cleanReras));
        formData.append('reraNumber', cleanReras[0]?.reraNumber || '');
        formData.append('city', addListingForm.city.trim());
        formData.append('state', addListingForm.state.trim());
        formData.append('locality', addListingForm.locality.trim());
        formData.append('fullAddress', addListingForm.fullAddress.trim());
        formData.append('pincode', addListingForm.pincode.trim());
        formData.append('latitude', addListingForm.latitude.trim());
        formData.append('longitude', addListingForm.longitude.trim());
        formData.append('possessionDate', addListingForm.possessionDate.trim());
        formData.append('loanApproved', String(Boolean(addListingForm.loanApproved)));
        formData.append('ocReceived', String(Boolean(addListingForm.ocReceived)));
        formData.append('ccReceived', String(Boolean(addListingForm.ccReceived)));
        formData.append('keyHandover', String(Boolean(addListingForm.keyHandover)));
        if (addListingForm.price !== '') formData.append('price', String(Number(addListingForm.price) || 0));
        if (addListingForm.bedrooms !== '') formData.append('bedrooms', addListingForm.bedrooms.trim());
        if (addListingForm.carpetArea !== '') formData.append('carpetArea', addListingForm.carpetArea.trim());
        if (addListingForm.builtUpArea !== '') formData.append('builtUpArea', addListingForm.builtUpArea.trim());
        if (addListingForm.totalFloors !== '') formData.append('totalFloors', addListingForm.totalFloors.trim());
        if (addListingForm.furnishing) formData.append('furnishing', addListingForm.furnishing);
        if (addListingForm.facingDirection) formData.append('facingDirection', addListingForm.facingDirection);
        if (addListingForm.parking) formData.append('parking', addListingForm.parking);

        const cleanPropBhk = [];
        (addListingForm.bhkConfigurations || []).forEach((b) => {
          if (String(b.bhkType || '').trim() && Number(b.minPrice) > 0) {
            const idx = cleanPropBhk.length;
            cleanPropBhk.push({
              bhk: String(b.bhkType).trim(),
              bhkType: String(b.bhkType).trim(),
              price: Number(b.minPrice),
              carpetArea: b.carpetArea !== '' ? Number(b.carpetArea) : null,
              planImage: b.existingPlanImage || null,
            });
            if (b.planFile) {
              formData.append(`bhkPlan_${idx}`, b.planFile);
            }
          }
        });
        formData.append('bhkConfigurations', JSON.stringify(cleanPropBhk));
        formData.append('allowInstallments', String(Boolean(addListingForm.allowInstallments)));
        if (addListingForm.allowInstallments) {
          formData.append('installmentDetails', JSON.stringify(addListingForm.installmentDetails || {}));
        }

        formData.append('amenities', JSON.stringify(addListingForm.amenities || []));
        formData.append('description', addListingForm.description.trim());
        formData.append('approvalStatus', addListingForm.approvalStatus || 'approved');
        formData.append('adminNote', addListingForm.adminNote.trim());

        addListingForm.mediaFiles.forEach((m) => {
          if (m?.file) formData.append('images', m.file);
        });
        addListingForm.videoFiles.forEach((v) => {
          if (v?.file) formData.append('videos', v.file);
        });
        if (editingListingId) {
          formData.append('existingImages', JSON.stringify(addListingForm.existingMediaUrls || []));
          formData.append('existingVideos', JSON.stringify(addListingForm.existingVideoUrls || []));
        }
      }

      const isEditMode = Boolean(editingListingId);
      const endpoint = isEditMode
        ? (isProject ? `/admin/projects/${editingListingId}` : `/admin/properties/${editingListingId}`)
        : (isProject ? '/admin/projects' : '/admin/properties');

      const res = isEditMode
        ? await API.patch(endpoint, formData, { headers: { 'Content-Type': 'multipart/form-data' } })
        : await API.post(endpoint, formData, { headers: { 'Content-Type': 'multipart/form-data' } });

      if (res.data?.status === 'success') {
        showToast(
          `${isProject ? 'Project' : 'Property'} "${addListingForm.title.trim()}" ${
            isEditMode ? 'updated' : `added under ${targetBuilder?.companyName || targetBuilder?.name || 'Builder'}`
          }!`,
          'success'
        );
        revokeListingPreviews(addListingForm.mediaFiles);
        setEditingListingId(null);
        setIsAddListingOpen(false);
        setAddListingStep(1);
        setAddListingForm({ ...INITIAL_ADD_LISTING_FORM });
        await fetchInventory();
        window.dispatchEvent(new CustomEvent('admin-data-sync'));
      } else {
        showToast(res.data?.message || `Failed to ${isEditMode ? 'update' : 'add'} listing.`, 'error');
      }
    } catch (err) {
      console.error('Create builder listing error:', err);
      showToast(err?.response?.data?.message || 'Error creating builder listing.', 'error');
    } finally {
      setIsCreatingListing(false);
    }
  };

  // ── 15. Semantic Badge Helpers (BADGES_UI_DESIGN_SYSTEM.md Spec) ───────────
  const getBuilderStatusBadge = (status, size = 'xs') => {
    switch (status) {
      case 'Approved':
        return <Badge.Active size={size}>Approved</Badge.Active>;
      case 'Pending':
        return <Badge.Pending size={size} pulse>Needs Audit</Badge.Pending>;
      case 'Suspended':
      case 'Rejected':
        return <Badge.Offline size={size}>Suspended</Badge.Offline>;
      default:
        return <Badge color="slate" variant="pastel" size={size}>{status || 'Unknown'}</Badge>;
    }
  };

  const getProjectStatusBadge = (status, size = 'xs') => {
    switch (status) {
      case 'Sold':
        return <Badge.Sold size={size}>Sold Out</Badge.Sold>;
      case 'Published':
      case 'Approved':
        return <Badge.Approved size={size}>Published</Badge.Approved>;
      case 'Draft':
      case 'Pending':
        return <Badge.Pending size={size} pulse>Draft</Badge.Pending>;
      case 'Archived':
      case 'Rejected':
        return <Badge.Rejected size={size}>Archived</Badge.Rejected>;
      default:
        return <Badge color="slate" variant="pastel" size={size}>{status || 'Unknown'}</Badge>;
    }
  };

  const getTrustBadge = (score, size = 'xs') => {
    if (score >= 90) {
      return <Badge color="emerald" variant="pastel" size={size} icon={<ShieldCheck size={10} className="shrink-0" />}>{score}% A+</Badge>;
    }
    if (score >= 70) {
      return <Badge color="amber" variant="pastel" size={size} icon={<ShieldAlert size={10} className="shrink-0" />}>{score}% Tier-2</Badge>;
    }
    return <Badge color="red" variant="pastel" size={size} icon={<AlertTriangle size={10} className="shrink-0" />}>{score}% Watch</Badge>;
  };

  return (
    <div className="space-y-5 pb-12">
      {/* ── 01. TOAST NOTIFICATION ── */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-[80] flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-2xl backdrop-blur-md border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-primary)] animate-slide-down">
          {toast.type === 'success' && <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />}
          {toast.type === 'error' && <XCircle size={16} className="text-rose-500 shrink-0" />}
          {toast.type === 'info' && <Check size={16} className="text-brand shrink-0" />}
          <span className="text-xs font-semibold">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer ml-2"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* ── 02. TOP HEADER & PIPELINE SLIDING SWITCH ── */}
      <div className="flex min-w-0 flex-col xl:flex-row xl:items-center justify-between gap-3.5 pb-2 border-b border-[var(--border)]">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
              Builders & Projects
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#52c99b]/15 text-[#064e3b] dark:bg-[#1a4a38]/40 dark:text-[#6ee7b7] border border-[#52c99b]/25">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live Sync • {lastSyncTime}
            </span>
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Audit builder credentials, RERA licenses, and moderate real estate developments on GharMB
          </p>
        </div>

        {/* Pipeline Toggle (Builders vs Builder Projects Sliding Switch) + Add Builder */}
        <div className="flex w-full min-w-0 flex-wrap items-center gap-2 self-start xl:w-auto xl:self-auto">
          <div className="relative flex w-full min-w-0 items-stretch p-1 bg-[var(--bg-muted)]/80 rounded-2xl sm:w-auto border border-[var(--border)] text-xs font-semibold select-none shadow-inner-xs">
            {/* Sliding Pill Indicator */}
            <span
              className={`absolute top-1 bottom-1 rounded-full shadow-xs transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none ${
                activeTab === 'builders' ? 'bg-[#52c99b] dark:bg-[#1a4a38]' : 'bg-[#c4b5fd] dark:bg-[#3b1968]'
              }`}
              style={{
                left: `${moduleIndicatorStyle.left}px`,
                width: `${moduleIndicatorStyle.width}px`,
                opacity: moduleIndicatorStyle.opacity
              }}
            />

            <button
              ref={(el) => { moduleTabRefs.current['builders'] = el; }}
              type="button"
              onClick={() => {
                setActiveTab('builders');
                setStatusFilter('All');
                setSecondaryFilter('ALL');
                setSelectedBuilder(null);
                setSelectedProject(null);
              }}
              className={`relative z-10 min-h-11 min-w-0 flex-1 px-2 sm:px-3.5 py-1.5 rounded-xl transition-colors duration-200 cursor-pointer flex items-center justify-center gap-1 text-center whitespace-normal leading-tight xl:min-h-0 xl:flex-initial xl:whitespace-nowrap ${
                activeTab === 'builders'
                  ? 'text-[#064e3b] dark:text-[#6ee7b7] font-bold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium'
              }`}
            >
              <HardHat size={13} className="shrink-0" />
              <span>Builders</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold transition-colors ${
                activeTab === 'builders'
                  ? 'bg-[#064e3b]/15 text-[#064e3b] dark:bg-[#6ee7b7]/25 dark:text-[#6ee7b7]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border)]'
              }`}>
                {builders.length}
              </span>
            </button>

            <button
              ref={(el) => { moduleTabRefs.current['projects'] = el; }}
              type="button"
              onClick={() => {
                setActiveTab('projects');
                setStatusFilter('All');
                setSecondaryFilter('ALL');
                setSelectedBuilderFilter('ALL');
                setSelectedBuilder(null);
                setSelectedProject(null);
              }}
              className={`relative z-10 min-h-11 min-w-0 flex-1 px-2 sm:px-3.5 py-1.5 rounded-xl transition-colors duration-200 cursor-pointer flex items-center justify-center gap-1 text-center whitespace-normal leading-tight xl:min-h-0 xl:flex-initial xl:whitespace-nowrap ${
                activeTab === 'projects'
                  ? 'text-[#4c1d95] dark:text-[#ddd6fe] font-bold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium'
              }`}
            >
              <Layers size={13} className="shrink-0" />
              <span className="min-w-0">Builder Projects &amp; Properties</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold transition-colors ${
                activeTab === 'projects'
                  ? 'bg-[#4c1d95]/15 text-[#4c1d95] dark:bg-[#ddd6fe]/25 dark:text-[#ddd6fe]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border)]'
              }`}>
                {allInventoryItems.length}
              </span>
            </button>
          </div>

          {activeTab === 'projects' && builders.length > 0 && (
            <button
              type="button"
              onClick={() => openAddListingModal(null, inventoryTypeFilter === 'PROPERTIES' ? 'property' : 'project')}
              className="min-h-11 xl:min-h-8 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 whitespace-nowrap"
              title="Add new property or project for a builder"
            >
              <Plus size={14} strokeWidth={2.5} />
              <span>Add Listing</span>
            </button>
          )}

          <button
            type="button"
            onClick={openAddBuilderModal}
            className="min-h-11 xl:min-h-8 px-3 rounded-xl bg-brand hover:bg-brand-dark text-white text-xs font-bold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 whitespace-nowrap"
            title="Add new builder / developer partner"
          >
            <Plus size={14} strokeWidth={2.5} />
            <span>Add Builder</span>
          </button>

          <button
            type="button"
            onClick={refreshAllData}
            disabled={isRefreshing || isLoadingBuilders || isLoadingProjects}
            className="p-2 border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-xl transition-all cursor-pointer shadow-2xs disabled:opacity-50"
            title="Refresh listings & builders"
          >
            <RefreshCw size={14} className={isRefreshing ? 'animate-spin text-brand' : ''} />
          </button>
        </div>
      </div>

      {/* ── 03. 4 STANDARDIZED TOP-ACCENT KPI METRICS CARDS ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {[
          {
            key: 'kpi_total',
            title: activeTab === 'builders' ? 'Total Builders' : 'Total Projects',
            value: currentCounts.total,
            subtitle: activeTab === 'builders' ? 'Registered entities' : 'Active developments',
            tag: 'Entities',
            icon: activeTab === 'builders' ? Building2 : Layers,
            isActive: statusFilter === 'All',
            activeAccent: 'border-t-2 border-t-brand ring-1 ring-brand/30',
            onClick: () => setStatusFilter('All')
          },
          {
            key: 'kpi_pending',
            title: 'Needs Audit',
            value: currentCounts.pending,
            subtitle: activeTab === 'builders' ? 'Awaiting verification' : 'Draft / Moderation',
            tag: currentCounts.pending > 0 ? `${currentCounts.pending} Pending` : 'All Clear',
            icon: Clock,
            pulse: currentCounts.pending > 0,
            isActive: statusFilter === 'Pending',
            activeAccent: 'border-t-2 border-t-amber-500 ring-1 ring-amber-500/30',
            onClick: () => setStatusFilter('Pending')
          },
          {
            key: 'kpi_approved',
            title: activeTab === 'builders' ? 'RERA Verified' : 'Published Live',
            value: currentCounts.approved,
            subtitle: activeTab === 'builders' ? 'Compliant & active' : 'Live on platform',
            tag: 'Live',
            icon: CheckCircle2,
            isActive: statusFilter === 'Approved',
            activeAccent: 'border-t-2 border-t-emerald-500 ring-1 ring-emerald-500/30',
            onClick: () => setStatusFilter('Approved')
          },
          {
            key: 'kpi_suspended',
            title: activeTab === 'builders' ? 'Suspended / Rejected' : 'Archived',
            value: currentCounts.suspended,
            subtitle: 'Offline / Restricted',
            tag: 'Off-Market',
            icon: XCircle,
            isActive: statusFilter === 'Suspended',
            activeAccent: 'border-t-2 border-t-rose-500 ring-1 ring-rose-500/30',
            onClick: () => setStatusFilter('Suspended')
          }
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.key}
              onClick={card.onClick}
              className={`group bg-[var(--bg-surface)] rounded-xl p-3.5 shadow-2xs hover:shadow-xs hover:-translate-y-0.5 transition-all duration-200 relative overflow-hidden flex flex-col justify-between border border-[var(--border)] text-left cursor-pointer ${
                card.isActive ? card.activeAccent : 'border-t-2 border-t-[var(--border)] hover:border-t-brand'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                    {card.title}
                    {card.pulse && <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />}
                  </span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xl font-bold tracking-tight text-[var(--text-primary)]">
                      {card.value}
                    </span>
                  </div>
                </div>

                <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-110 text-brand bg-brand/10">
                  <Icon size={16} strokeWidth={2} />
                </div>
              </div>

              <div className="mt-2.5 pt-2 border-t border-[var(--border)] flex items-center justify-between text-[11px]">
                <span className="text-[var(--text-muted)] truncate">{card.subtitle}</span>
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded text-[var(--text-muted)]">
                  {card.tag}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── 04. HIGH-VISIBILITY PENDING AUDIT PRIORITY BANNER ── */}
      {currentCounts.pending > 0 && (
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
              <ShieldAlert size={16} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-xs font-bold text-[var(--text-primary)]">
                  {currentCounts.pending} {activeTab === 'builders' ? 'Builder Authorization' : 'Project Moderation'} Request{currentCounts.pending > 1 ? 's' : ''} Awaiting Review
                </h4>
                <Badge.Pending size="xs" pulse>Priority Action</Badge.Pending>
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-relaxed">
                {activeTab === 'builders'
                  ? 'Verify state RERA license certificates, corporate PAN numbers, and company registration before granting live publishing credentials.'
                  : 'Examine blueprint approvals, investment score parameters, and RERA registration proofs before publishing project inventory.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setStatusFilter('Pending')}
              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Clock size={13} /> Filter Pending ({currentCounts.pending})
            </button>
            {activeTab === 'builders' && builders.find(b => b.status === 'Pending') && (
              <button
                type="button"
                onClick={() => setSelectedBuilder(builders.find(b => b.status === 'Pending'))}
                className="px-3 py-1.5 bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] border border-[var(--border)] text-[var(--text-primary)] rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
              >
                Review First <ChevronRight size={13} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── 05. SLIDING STATUS TOGGLE SWITCH (BADGES DESIGN SYSTEM TOKENS) ── */}
      <div className="flex items-center overflow-x-auto scrollbar-none py-1 border-b border-[var(--border)]/60">
        <div className="relative inline-flex items-center p-1 bg-[var(--bg-muted)]/80 rounded-full border border-[var(--border)] text-xs font-semibold select-none shadow-inner-xs">
          {/* Sliding Pill Indicator */}
          <span
            className={`absolute top-1 bottom-1 rounded-full shadow-xs transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none ${activeStatusTab.activeBg}`}
            style={{
              left: `${statusIndicatorStyle.left}px`,
              width: `${statusIndicatorStyle.width}px`,
              opacity: statusIndicatorStyle.opacity
            }}
          />

          {statusTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = statusFilter === tab.key;

            return (
              <button
                key={tab.key}
                ref={(el) => { statusTabRefs.current[tab.key] = el; }}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`relative z-10 px-3.5 py-1.5 rounded-full transition-colors duration-200 cursor-pointer flex items-center gap-2 whitespace-nowrap text-xs ${
                  isActive
                    ? `${tab.activeText} font-bold`
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium'
                }`}
              >
                <Icon size={13} className="shrink-0" />
                <span>{tab.label}</span>
                <span className={`min-w-[18px] h-4 px-1.5 rounded-full text-[10px] font-bold inline-flex items-center justify-center transition-colors ${
                  isActive
                    ? tab.activeCountBg
                    : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border)]'
                }`}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── 06. TOOLBAR: SEARCH, CATEGORY PILLS & VIEW SWITCHER ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3 bg-[var(--bg-surface)] p-2.5 sm:p-3 rounded-2xl border border-[var(--border)] shadow-2xs">
        {/* Search Input Row + Mobile View Toggle */}
        <div className="flex items-center gap-2 w-full md:w-auto md:flex-1 md:max-w-md">
          <div className="relative flex-1">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={activeTab === 'builders' ? 'Search by company, RERA, applicant, city...' : 'Search by project name, developer, locality...'}
              className="w-full pl-9 pr-8 py-2 bg-[var(--bg-muted)]/60 hover:bg-[var(--bg-muted)] focus:bg-[var(--bg-surface)] border border-transparent focus:border-brand/40 text-xs font-medium rounded-xl text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X size={12} />
              </button>
            )}
          </div>

          {/* Mobile View Switcher (Pinned next to Search, never hidden by pill scroll) */}
          <div className="flex md:hidden items-center p-0.5 bg-[var(--bg-muted)]/90 rounded-xl border border-[var(--border)] shrink-0 shadow-2xs">
            <button
              type="button"
              onClick={() => handleSetViewMode('table')}
              className={`p-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-[var(--bg-surface)] text-brand shadow-2xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
              title="Table view"
            >
              <List size={14} />
            </button>
            <button
              type="button"
              onClick={() => handleSetViewMode('grid')}
              className={`p-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[var(--bg-surface)] text-brand shadow-2xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
              title="Grid view"
            >
              <LayoutGrid size={14} />
            </button>
          </div>
        </div>

        {/* Secondary Category Filters & Desktop View Switcher */}
        <div className="flex min-w-0 items-center justify-between gap-2 overflow-x-auto scrollbar-none w-full xl:w-auto -mx-1 px-1 xl:mx-0 xl:px-0">
          <div className="flex items-center gap-1.5 sm:gap-2">
            {activeTab === 'builders' ? (
              [
                { key: 'ALL', label: 'All Builders' },
                { key: 'RERA_DOC', label: 'With RERA Doc' },
                { key: 'ISO', label: 'ISO Certified' },
                { key: 'HIGH_TRUST', label: 'Top Trust (80%+)' },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setSecondaryFilter(f.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                    secondaryFilter === f.key
                      ? 'bg-[var(--text-primary)] text-[var(--bg-surface)] shadow-2xs'
                      : 'bg-[var(--bg-muted)]/70 text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {f.label}
                </button>
              ))
            ) : (
              <>
                {/* Type Switcher: All, Projects, Properties */}
                <div className="flex items-center p-0.5 bg-[var(--bg-muted)] rounded-xl border border-[var(--border)] shrink-0">
                  {[
                    { key: 'ALL', label: `All (${allInventoryItems.length})` },
                    { key: 'PROJECTS', label: `Projects (${projects.length})` },
                    { key: 'PROPERTIES', label: `Properties (${allBuilderProperties.length})` },
                  ].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setInventoryTypeFilter(t.key)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                        inventoryTypeFilter === t.key
                          ? 'bg-[var(--bg-surface)] text-brand shadow-2xs font-bold'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {/* Filter by Specific Builder */}
                <select
                  value={selectedBuilderFilter}
                  onChange={(e) => setSelectedBuilderFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-[var(--bg-muted)]/70 border border-[var(--border)] text-[var(--text-primary)] outline-none cursor-pointer max-w-[180px] shrink-0"
                >
                  <option value="ALL">All Builders ({builders.length})</option>
                  {builders.map((b) => (
                    <option key={b._id} value={b._id}>
                      {b.companyName || b.name}
                    </option>
                  ))}
                </select>

                {[
                  { key: 'ALL', label: 'All Categories' },
                  { key: 'RESIDENTIAL', label: 'Residential' },
                  { key: 'COMMERCIAL', label: 'Commercial' },
                  { key: 'UNDER_CONST', label: 'Under Construction' },
                  { key: 'READY', label: 'Ready to Move' },
                  { key: 'NEW_LAUNCH', label: 'New Launch' },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setSecondaryFilter(f.key)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                      secondaryFilter === f.key
                        ? 'bg-[var(--text-primary)] text-[var(--bg-surface)] shadow-2xs'
                        : 'bg-[var(--bg-muted)]/70 text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </>
            )}
          </div>

          {/* Desktop View Switcher: List vs Grid Sliding Switch (hidden on mobile, shown on md+) */}
          <div className="hidden md:flex items-center shrink-0">
            <div className="h-5 w-[1px] bg-[var(--border)] mx-1" />
            <div className="relative inline-flex items-center p-1 bg-[var(--bg-muted)]/80 rounded-full border border-[var(--border)] text-xs font-semibold select-none shadow-inner-xs">
              <span
                className="absolute top-1 bottom-1 rounded-full shadow-xs transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none bg-[#bae6fd] dark:bg-[#113c54]"
                style={{
                  left: `${viewModeIndicatorStyle.left}px`,
                  width: `${viewModeIndicatorStyle.width}px`,
                  opacity: viewModeIndicatorStyle.opacity
                }}
              />
              <button
                ref={(el) => { viewModeRefs.current['table'] = el; }}
                type="button"
                onClick={() => handleSetViewMode('table')}
                className={`relative z-10 px-3 py-1 rounded-full transition-colors duration-200 cursor-pointer flex items-center justify-center gap-1.5 text-xs ${
                  viewMode === 'table'
                    ? 'text-[#075985] dark:text-[#7dd3fc] font-bold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium'
                }`}
                title="Table view"
              >
                <List size={13} />
                <span>List</span>
              </button>
              <button
                ref={(el) => { viewModeRefs.current['grid'] = el; }}
                type="button"
                onClick={() => handleSetViewMode('grid')}
                className={`relative z-10 px-3 py-1 rounded-full transition-colors duration-200 cursor-pointer flex items-center justify-center gap-1.5 text-xs ${
                  viewMode === 'grid'
                    ? 'text-[#075985] dark:text-[#7dd3fc] font-bold'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium'
                }`}
                title="Grid view"
              >
                <LayoutGrid size={13} />
                <span>Grid</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── 07. MAIN INVENTORY DISPLAY (TABLE OR GRID) ── */}
      {activeTab === 'builders' ? (
        /* ======================== BUILDERS VIEW ======================== */
        isLoadingBuilders ? (
          <div className="py-20 flex flex-col items-center justify-center text-center">
            <AdminLoader text="Loading registered builder credentials..." />
          </div>
        ) : filteredBuilders.length === 0 ? (
          <div className="p-16 text-center bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl">
            <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-[var(--bg-muted)] flex items-center justify-center text-[var(--text-muted)]">
              <CheckCircle2 size={24} className="text-emerald-500" />
            </div>
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              {statusFilter === 'Pending' ? 'All Builder Applications Reviewed!' : 'No Matching Builders Found'}
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-1 max-w-sm mx-auto">
              {statusFilter === 'Pending'
                ? 'There are currently no builder applications awaiting verification.'
                : 'Try adjusting your search criteria or resetting filters.'}
            </p>
            {(searchQuery || statusFilter !== 'All' || secondaryFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => { setSearchQuery(''); setStatusFilter('All'); setSecondaryFilter('ALL'); }}
                className="mt-4 px-4 py-2 bg-brand/10 text-brand hover:bg-brand/15 rounded-xl text-xs font-bold cursor-pointer transition-colors"
              >
                Clear All Filters
              </button>
            )}
          </div>
        ) : viewMode === 'table' ? (
          /* Table View: Responsive Display (Mobile Cards on < md + Desktop Data Table on >= md) */
          <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-2xs">
            {/* ── MOBILE CARDS VIEW: (Visible on Mobile < md, Hidden on Desktop) ── */}
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)]/70 px-3 py-2 xl:hidden">
              <p className="text-[11px] text-[var(--text-muted)]">{showAllColumns ? 'Swipe the table to see every column.' : 'Tap a card to view its details.'}</p>
              <button type="button" aria-pressed={showAllColumns} onClick={() => setShowAllColumns((visible) => !visible)}
                className="min-h-11 shrink-0 rounded-lg border border-[var(--border)] px-3 text-xs font-semibold text-brand">
                {showAllColumns ? 'Show cards' : 'Show all columns'}
              </button>
            </div>
            <div className={`${showAllColumns ? 'hidden' : 'block'} xl:hidden divide-y divide-[var(--border)]/70`}>
              {filteredBuilders.map((b) => {
                const bListings = getBuilderListings(b);
                const totalCount = bListings.all.length;
                const propCount = bListings.properties.length;
                const projCount = bListings.projects.length;

                return (
                  <div
                    key={b._id}
                    onClick={() => { setSelectedBuilder(b); setBuilderDrawerTab('overview'); }}
                    className="listing-mobile-record p-3.5 sm:p-4 hover:bg-[var(--bg-muted)]/35 transition-colors cursor-pointer space-y-3"
                  >
                    {/* Top Row: Logo, Name, ID, City & Status/Live Pill */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative w-10 h-10 rounded-xl overflow-hidden bg-[var(--bg-muted)] shrink-0 border border-[var(--border)] flex items-center justify-center">
                          {b.builderDocs?.companyLogo ? (
                            <SmoothImage src={b.builderDocs.companyLogo} alt={b.name} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full bg-brand/15 text-brand font-black text-sm flex items-center justify-center">
                              {b.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-sm text-[var(--text-primary)] hover:text-brand transition-colors [overflow-wrap:anywhere]" title={b.name}>
                            {b.name}
                          </h3>
                          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] mt-0.5 [overflow-wrap:anywhere]">
                            <span className="font-mono font-semibold text-[10.5px] text-brand">{b.id}</span>
                            <span>•</span>
                            <span className="flex items-center gap-0.5 [overflow-wrap:anywhere]">
                              <MapPin size={10} className="text-brand shrink-0" />
                              <span className="[overflow-wrap:anywhere]">{b.cityOfOperation}</span>
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Status Badge & Screen Toggle */}
                      <div className="shrink-0 flex flex-col items-end gap-1" onClick={(e) => e.stopPropagation()}>
                        {getBuilderStatusBadge(b.status, 'xs')}
                        {b.status === 'Approved' && (
                          <button
                            type="button"
                            onClick={(e) => handleToggleDeveloperLive(b, e)}
                            disabled={togglingLiveId === b._id}
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[8.5px] font-bold tracking-tight transition-all cursor-pointer border shadow-2xs ${
                              b.isLive
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500 hover:text-white'
                                : 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-500/30 hover:bg-brand hover:text-white hover:border-brand'
                            }`}
                            title={b.isLive ? 'Live on app screen. Click to turn OFF.' : 'Off-screen. Click to give screen permission.'}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${b.isLive ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-400'}`} />
                            <span>{togglingLiveId === b._id ? '...' : b.isLive ? 'Screen: ON' : 'Screen: OFF'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Middle Info Badges Grid */}
                    <div className="grid grid-cols-2 gap-2 text-xs pt-0.5">
                      {/* RERA License */}
                      <div className="bg-[var(--bg-muted)]/40 border border-[var(--border)]/60 rounded-lg p-2 min-w-0">
                        <span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-muted)] block">RERA License</span>
                        <div className="flex items-center gap-1 mt-0.5 [overflow-wrap:anywhere]">
                          <span className="font-mono text-[11px] font-medium text-[var(--text-primary)] [overflow-wrap:anywhere]">{b.rera}</span>
                        </div>
                        {b.builderDocs?.reraCertificate && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openDocumentPreview(b.builderDocs.reraCertificate, `RERA - ${b.name}`);
                            }}
                            className="inline-flex items-center gap-1 text-[9.5px] font-semibold text-brand hover:underline mt-1 cursor-pointer"
                          >
                            <FileText size={9} /> View Cert
                          </button>
                        )}
                      </div>

                      {/* Portfolio & Listings */}
                      <div className="bg-[var(--bg-muted)]/40 border border-[var(--border)]/60 rounded-lg p-2 min-w-0">
                        <span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-muted)] block">Portfolio</span>
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${
                            totalCount > 0
                              ? 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20'
                              : 'bg-zinc-500/10 text-zinc-600 dark:text-zinc-400 border-zinc-500/20'
                          }`}>
                            <Building2 size={10} /> {totalCount} Listed
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)] font-mono">
                            {propCount} Props • {projCount} Projs
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Trust & Experience Strip */}
                    <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--border)]/50 text-xs text-[var(--text-muted)]">
                      <div className="flex items-center gap-2">
                        {getTrustBadge(b.trust, 'xs')}
                        <span className="text-[11px] font-medium">{b.yearsInBusinessText}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[10px]">
                        {b.builderDocs?.panCard ? (
                          <span className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/20 font-medium">PAN Verified</span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded bg-zinc-500/10 text-zinc-500 border border-zinc-500/20 font-medium">PAN: None</span>
                        )}
                      </div>
                    </div>

                    {/* Priority Setting Strip */}
                    <div className="listing-priority-card" onClick={(event) => event.stopPropagation()}>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[var(--text-primary)]">App Priority</p>
                        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">1 is the top position</p>
                      </div>
                      <BuilderPriority builder={b} saving={savingPriorityId === b._id} onSave={handleSavePriority} />
                    </div>

                    {/* Action Buttons Grid (2-column touch-friendly layout, zero clipping) */}
                    <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[var(--border)]/50" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => { setSelectedBuilder(b); setBuilderDrawerTab('overview'); }}
                        className="h-11 px-2 rounded-lg text-xs font-semibold bg-[var(--bg-muted)] hover:bg-brand hover:text-white text-[var(--text-secondary)] border border-[var(--border)] transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs active:scale-95"
                        title="View Builder & Projects"
                      >
                        <Eye size={12} />
                        <span>View ({totalCount})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openAddListingModal(b)}
                        className="h-11 px-2 rounded-lg text-xs font-semibold bg-emerald-500/10 hover:bg-emerald-600 text-emerald-700 dark:text-emerald-400 hover:text-white border border-emerald-500/20 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs active:scale-95"
                        title="Add Property or Project for this Builder"
                      >
                        <Plus size={12} strokeWidth={2.5} />
                        <span>Add Listing</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setEditTargetBuilder(b)}
                        className="h-11 px-2 rounded-lg text-xs font-semibold bg-amber-500/10 hover:bg-amber-600 text-amber-700 dark:text-amber-400 hover:text-white border border-amber-500/20 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs active:scale-95"
                        title="Edit Builder or Projects / Properties"
                      >
                        <Pencil size={12} />
                        <span>Edit</span>
                      </button>

                      {b.status !== 'Approved' && (
                        <button
                          type="button"
                          onClick={() => updateBuilderStatus(b, 'Approved')}
                          disabled={isSubmittingAction}
                          className="h-11 px-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs active:scale-95 disabled:opacity-50"
                          title="Approve Builder"
                        >
                          <Check size={12} strokeWidth={2.5} />
                          <span>Approve</span>
                        </button>
                      )}

                      {b.status !== 'Suspended' && b.status !== 'Rejected' && (
                        <button
                          type="button"
                          onClick={() => setRejectPrompt({ item: b, type: 'builder' })}
                          disabled={isSubmittingAction}
                          className={`h-11 px-2 rounded-lg text-xs font-semibold bg-rose-500/10 hover:bg-rose-600 text-rose-700 dark:text-rose-400 hover:text-white border border-rose-500/20 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs active:scale-95 disabled:opacity-50 ${
                            b.status !== 'Approved' ? 'col-span-2' : ''
                          }`}
                          title="Suspend License"
                        >
                          <Ban size={12} strokeWidth={2.5} />
                          <span>Suspend Developer</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ── DESKTOP DATA TABLE: (Hidden on Mobile < md, Visible on Desktop >= md) ── */}
            <div role="region" aria-label="All listing table columns" tabIndex={0} className={`${showAllColumns ? 'block' : 'hidden'} xl:block w-full max-w-full overflow-x-auto overscroll-x-contain custom-scrollbar focus-visible:outline-2 focus-visible:outline-brand`}>
              <table className="listing-data-table w-full text-left border-collapse table-fixed min-w-[1140px]">
                <colgroup>
                  <col className="w-[17%]" />
                  <col className="w-[10%]" />
                  <col className="w-[11%]" />
                  <col className="w-[11%]" />
                  <col className="w-[8%]" />
                  <col className="w-[8%]" />
                  <col className="w-[10%]" />
                  <col className="w-[9%]" />
                  <col className="w-[16%]" />
                </colgroup>
                <thead className="bg-[var(--bg-muted)]/40 text-[var(--text-muted)] uppercase text-[9.5px] font-bold tracking-wider border-b border-[var(--border)] select-none whitespace-nowrap">
                  <tr>
                    <th scope="col">Company / Legal Entity</th>
                    <th scope="col">RERA License</th>
                    <th scope="col">Portfolio & Listings</th>
                    <th scope="col">Verification Proofs</th>
                    <th scope="col">Experience</th>
                    <th scope="col">Trust Rating</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="listing-priority-cell" title="0 uses the default order; 1 is the top position">App Priority</th>
                    <th scope="col" className="py-2.5 pl-2 pr-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]/60 text-xs">
                  {filteredBuilders.map((b) => (
                    <tr
                      key={b._id}
                      onClick={() => { setSelectedBuilder(b); setBuilderDrawerTab('overview'); }}
                      className="hover:bg-[var(--bg-muted)]/35 transition-colors cursor-pointer group"
                    >
                      {/* Column 1: Company Logo / Name */}
                      <td className="listing-data-cell">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="relative w-8 h-8 rounded-lg min-w-0 bg-[var(--bg-muted)] shrink-0 border border-[var(--border)] flex items-center justify-center">
                            {b.builderDocs?.companyLogo ? (
                              <SmoothImage src={b.builderDocs.companyLogo} alt={b.name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full bg-brand/15 text-brand font-black text-xs flex items-center justify-center">
                                {b.name.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-bold text-xs text-[var(--text-primary)] group-hover:text-brand transition-colors [overflow-wrap:anywhere]" title={b.name}>
                                {b.name}
                              </span>
                              {b.isIsoCertified && (
                                <span className="text-[8px] font-bold px-1.5 py-0.2 rounded bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/20 shrink-0">
                                  ISO
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--text-muted)] [overflow-wrap:anywhere] font-mono mt-0.5 leading-tight">
                              <span className="text-brand font-semibold">{b.id}</span>
                              <span className="text-[var(--border)] font-sans">•</span>
                              <span className="font-sans [overflow-wrap:anywhere] flex items-center gap-0.5">
                                <MapPin size={10} className="shrink-0 text-[var(--text-muted)]" /> {b.cityOfOperation}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Column 2: RERA License */}
                      <td className="listing-data-cell">
                        <div className="min-w-0 flex flex-col justify-center">
                          <div className="flex items-center gap-1 font-mono font-semibold text-xs text-[var(--text-primary)] [overflow-wrap:anywhere]">
                            <span className="[overflow-wrap:anywhere]">{b.rera}</span>
                            {b.rera && b.rera !== 'Pending Check' && (
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); copyToClipboard(b.rera, 'RERA Number'); }}
                                className="text-[var(--text-muted)] hover:text-brand p-0.5 cursor-pointer shrink-0 transition-colors"
                                title="Copy RERA"
                              >
                                <Copy size={10} />
                              </button>
                            )}
                          </div>
                          <div className="mt-1">
                            {b.hasReraDoc ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openDocumentPreview(b.builderDocs.reraCertificate, `RERA Certificate - ${b.name}`);
                                }}
                                className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 px-1.5 py-0.5 rounded-md transition-all cursor-pointer"
                              >
                                <FileCheck size={10} /> View Cert
                              </button>
                            ) : (
                              <span className="text-[9.5px] font-medium text-amber-700 dark:text-amber-400">
                                No Cert File
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Column 3: Portfolio & Listings */}
                      <td className="listing-data-cell">
                        {(() => {
                          const listings = getBuilderListings(b);
                          const totalCount = listings.all.length;
                          const propCount = listings.properties.length;
                          const projCount = listings.projects.length;

                          return (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedBuilder(b);
                                setBuilderDrawerTab('properties');
                              }}
                              className="text-left group/btn cursor-pointer py-0.5 block w-fit"
                              title="Click to view all properties & projects of this builder"
                            >
                              <div className="flex items-center gap-1.5">
                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-bold border transition-all ${
                                  totalCount > 0
                                    ? 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20 group-hover/btn:bg-blue-600 group-hover/btn:text-white group-hover/btn:border-blue-600'
                                    : 'bg-[var(--bg-muted)] text-[var(--text-muted)] border-[var(--border)]'
                                }`}>
                                  <Building2 size={11} className="shrink-0" />
                                  <span>{totalCount > 0 ? `${totalCount} Listed` : '0 Listings'}</span>
                                </span>
                              </div>
                              <div className="text-[9.5px] text-[var(--text-muted)] mt-1 flex items-center gap-1 whitespace-nowrap">
                                <span>{propCount} Props</span>
                                <span>•</span>
                                <span>{projCount} Projs</span>
                              </div>
                            </button>
                          );
                        })()}
                      </td>

                      {/* Column 4: Verification Proofs */}
                      <td className="listing-data-cell">
                        <div className="min-w-0 flex flex-col justify-center">
                          {b.hasPanDoc ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openDocumentPreview(b.builderDocs.panCard, `PAN Card - ${b.name}`);
                              }}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-indigo-700 dark:text-indigo-400 bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 px-1.5 py-0.5 rounded-md transition-all cursor-pointer w-fit"
                            >
                              <FileText size={10} /> PAN Card
                            </button>
                          ) : (
                            <span className="text-[9.5px] text-[var(--text-muted)] italic">No PAN Upload</span>
                          )}
                          <span className="text-[9.5px] text-[var(--text-muted)] font-mono [overflow-wrap:anywhere] mt-1">
                            GST: {b.gstin !== 'Pending Submission' ? b.gstin : 'None'}
                          </span>
                        </div>
                      </td>

                      {/* Column 5: Experience */}
                      <td className="listing-data-cell">
                        <div className="min-w-0 flex flex-col justify-center">
                          <span className="font-semibold text-xs text-[var(--text-primary)] block leading-tight">
                            {b.yearsInBusinessText}
                          </span>
                          <span className="text-[9.5px] text-[var(--text-muted)] block mt-1">
                            {b.delivered} units built
                          </span>
                        </div>
                      </td>

                      {/* Column 6: Trust Rating */}
                      <td className="listing-data-cell">
                        <div className="flex items-center">
                          {getTrustBadge(b.trust, 'xs')}
                        </div>
                      </td>

                      {/* Column 7: Status & App Screen Permission */}
                      <td className="listing-data-cell">
                        <div className="flex flex-col gap-1 items-start">
                          {getBuilderStatusBadge(b.status, 'xs')}
                          {b.status === 'Approved' && (
                            <button
                              type="button"
                              onClick={(e) => handleToggleDeveloperLive(b, e)}
                              disabled={togglingLiveId === b._id}
                              className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[8.5px] font-bold tracking-tight transition-all cursor-pointer border shadow-2xs ${
                                b.isLive
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500 hover:text-white'
                                  : 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-500/30 hover:bg-brand hover:text-white hover:border-brand'
                              }`}
                              title={b.isLive ? 'Live on app screen. Click to revoke permission.' : 'Off-screen (Permission not given). Click to give permission and make Live on App.'}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${b.isLive ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-400'}`} />
                              <span>{togglingLiveId === b._id ? 'Updating...' : b.isLive ? 'Screen: ON' : 'Screen: OFF'}</span>
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Column 8: App Priority / Rank */}
                      <td className="listing-priority-cell" onClick={(event) => event.stopPropagation()}>
                        <BuilderPriority builder={b} saving={savingPriorityId === b._id} onSave={handleSavePriority} />
                      </td>

                      {/* Column 9: Actions */}
                      <td className="listing-data-cell">
                        <div className="listing-row-actions" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => { setSelectedBuilder(b); setBuilderDrawerTab('overview'); }}
                            className="w-7 h-7 rounded-lg flex items-center justify-center bg-[var(--bg-muted)]/70 hover:bg-brand hover:text-white text-[var(--text-secondary)] border border-[var(--border)] transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95"
                            title="View Builder & Projects"
                          >
                            <Eye size={12} />
                          </button>

                          <button
                            type="button"
                            onClick={() => openAddListingModal(b)}
                            className="w-7 h-7 rounded-lg flex items-center justify-center bg-emerald-500/10 hover:bg-emerald-600 text-emerald-700 dark:text-emerald-400 hover:text-white border border-emerald-500/20 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95"
                            title="Add Property / Project for this Builder"
                          >
                            <Plus size={12} strokeWidth={2.5} />
                          </button>

                          <button
                            type="button"
                            onClick={() => setEditTargetBuilder(b)}
                            className="w-7 h-7 rounded-lg flex items-center justify-center bg-amber-500/10 hover:bg-amber-600 text-amber-700 dark:text-amber-400 hover:text-white border border-amber-500/20 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95"
                            title="Edit Builder or Projects / Properties"
                          >
                            <Pencil size={12} />
                          </button>

                          {b.status !== 'Approved' && (
                            <button
                              type="button"
                              onClick={() => updateBuilderStatus(b, 'Approved')}
                              disabled={isSubmittingAction}
                              className="w-7 h-7 rounded-lg flex items-center justify-center bg-emerald-500/10 hover:bg-emerald-600 text-emerald-700 dark:text-emerald-400 hover:text-white border border-emerald-500/20 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95 disabled:opacity-50"
                              title="Approve & Authorize License"
                            >
                              <Check size={12} strokeWidth={2.5} />
                            </button>
                          )}

                          {b.status !== 'Suspended' && b.status !== 'Rejected' && (
                            <button
                              type="button"
                              onClick={() => setRejectPrompt({ item: b, type: 'builder' })}
                              disabled={isSubmittingAction}
                              className="w-7 h-7 rounded-lg flex items-center justify-center bg-rose-500/10 hover:bg-rose-600 text-rose-700 dark:text-rose-400 hover:text-white border border-rose-500/20 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95 disabled:opacity-50"
                              title="Reject or Suspend Builder"
                            >
                              <Ban size={12} strokeWidth={2.5} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-3.5 py-2 border-t border-[var(--border)] bg-[var(--bg-muted)]/20 flex items-center justify-between text-[11px] text-[var(--text-muted)] select-none">
              <span>Showing <span className="font-semibold text-[var(--text-primary)]">{filteredBuilders.length}</span> of {builders.length} registered builders</span>
              <span>Developer verification queue</span>
            </div>
          </div>
        ) : (
          /* Grid View: Clean, Interactive Cards */
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3.5">
            {filteredBuilders.map((b) => {
              const bListings = getBuilderListings(b);
              const totalCount = bListings.all.length;
              const propCount = bListings.properties.length;
              const projCount = bListings.projects.length;

              return (
                <div
                  key={b._id}
                  onClick={() => { setSelectedBuilder(b); setBuilderDrawerTab('overview'); }}
                  className="bg-[var(--bg-surface)] border border-[var(--border)] hover:border-brand/40 rounded-2xl p-4 shadow-2xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group"
                >
                  <div>
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="relative w-10 h-10 rounded-xl overflow-hidden bg-[var(--bg-muted)] shrink-0 border border-[var(--border)] flex items-center justify-center">
                        {b.builderDocs?.companyLogo ? (
                          <SmoothImage src={b.builderDocs.companyLogo} alt={b.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full bg-brand/15 text-brand font-black text-sm flex items-center justify-center">
                            {b.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {getBuilderStatusBadge(b.status, 'xs')}
                        {b.status === 'Approved' && (
                          <button
                            type="button"
                            onClick={(e) => handleToggleDeveloperLive(b, e)}
                            disabled={togglingLiveId === b._id}
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[8.5px] font-bold tracking-tight transition-all cursor-pointer border shadow-2xs ${
                              b.isLive
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500 hover:text-white'
                                : 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-500/30 hover:bg-brand hover:text-white hover:border-brand'
                            }`}
                            title={b.isLive ? 'Live on app screen. Click to turn OFF.' : 'Off-screen. Click to give screen permission.'}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${b.isLive ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-400'}`} />
                            <span>{togglingLiveId === b._id ? '...' : b.isLive ? 'Screen: ON' : 'Screen: OFF'}</span>
                          </button>
                        )}
                        {b.priority > 0 && (
                          <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/25" title={`App Display Priority Rank #${b.priority}`}>
                            #{b.priority}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Company Info */}
                    <div className="mt-3">
                      <h3 className="font-bold text-xs text-[var(--text-primary)] group-hover:text-brand transition-colors truncate" title={b.name}>
                        {b.name}
                      </h3>
                      <p className="text-[10px] text-[var(--text-muted)] font-mono mt-0.5">{b.id}</p>
                      <p className="text-[11px] text-[var(--text-muted)] flex items-center gap-1 mt-1 truncate">
                        <MapPin size={11} className="shrink-0 text-brand" /> {b.cityOfOperation}
                      </p>
                    </div>

                    {/* Portfolio & Listings Badge */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedBuilder(b);
                        setBuilderDrawerTab('properties');
                      }}
                      className="w-full mt-2.5 px-2.5 py-1.5 rounded-xl bg-[var(--bg-muted)]/70 hover:bg-brand/10 border border-[var(--border)] hover:border-brand/30 transition-all flex items-center justify-between text-left group/badge cursor-pointer"
                      title="View builder's properties and projects"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Building2 size={12} className="text-brand shrink-0" />
                        <span className="text-[11px] font-semibold text-[var(--text-primary)] group-hover/badge:text-brand truncate">
                          {totalCount > 0 ? `${totalCount} Listed` : 'No Listings'}
                        </span>
                      </div>
                      <span className="text-[9.5px] font-medium text-[var(--text-muted)] shrink-0">
                        {propCount} Props • {projCount} Projs
                      </span>
                    </button>

                    {/* Key Metrics Matrix */}
                    <div className="grid grid-cols-2 gap-1.5 mt-2.5 pt-2.5 border-t border-[var(--border)]/60 text-[10px]">
                      <div className="p-2 rounded-xl bg-[var(--bg-muted)]/50">
                        <span className="text-[var(--text-muted)] block text-[9px] uppercase">Experience</span>
                        <strong className="text-[var(--text-primary)]">{b.yearsInBusinessText}</strong>
                      </div>
                      <div className="p-2 rounded-xl bg-[var(--bg-muted)]/50">
                        <span className="text-[var(--text-muted)] block text-[9px] uppercase">Delivered</span>
                        <strong className="text-[var(--text-primary)]">{b.delivered} units</strong>
                      </div>
                    </div>

                    {/* Proofs & Trust */}
                    <div className="flex items-center justify-between gap-1 mt-2.5">
                      {b.hasReraDoc ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-[#52c99b]/20 px-2 py-0.5 rounded-full">
                          <FileCheck size={10} /> RERA Cert
                        </span>
                      ) : (
                        <span className="text-[9.5px] text-amber-700 dark:text-amber-400">No RERA File</span>
                      )}
                      {getTrustBadge(b.trust, 'xs')}
                    </div>
                  </div>

                {/* Card Footer Actions */}
                <div className="mt-4 pt-3 border-t border-[var(--border)] flex items-center justify-between gap-2" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => { setSelectedBuilder(b); setBuilderDrawerTab('overview'); }}
                    className="flex-1 py-1.5 px-2 bg-[var(--bg-muted)] hover:bg-[var(--bg-muted)]/80 text-[var(--text-primary)] rounded-xl text-[11px] font-semibold transition-all flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Eye size={12} /> Inspect
                  </button>
                  <button
                    type="button"
                    onClick={() => openAddListingModal(b)}
                    className="py-1.5 px-2.5 bg-emerald-500/10 hover:bg-emerald-600 text-emerald-700 dark:text-emerald-400 hover:text-white border border-emerald-500/20 rounded-xl text-[11px] font-semibold transition-all flex items-center justify-center gap-1 cursor-pointer"
                    title="Add Property / Project for this Builder"
                  >
                    <Plus size={11} strokeWidth={2.5} /> Add Listing
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditTargetBuilder(b)}
                    className="py-1.5 px-2.5 bg-amber-500/10 hover:bg-amber-600 text-amber-700 dark:text-amber-400 hover:text-white border border-amber-500/20 rounded-xl text-[11px] font-semibold transition-all flex items-center justify-center gap-1 cursor-pointer"
                    title="Edit Builder or Projects / Properties"
                  >
                    <Pencil size={11} /> Edit
                  </button>
                  {b.status === 'Pending' && (
                    <button
                      type="button"
                      onClick={() => updateBuilderStatus(b, 'Approved')}
                      disabled={isSubmittingAction}
                      className="py-1.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[11px] font-bold transition-all flex items-center gap-1 cursor-pointer shadow-xs disabled:opacity-50"
                    >
                      <Check size={12} strokeWidth={2.5} /> Approve
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        )
      ) : (
        /* ======================== PROJECTS VIEW ======================== */
        isLoadingProjects ? (
          <div className="py-20 flex flex-col items-center justify-center text-center">
            <AdminLoader text="Loading real estate developer projects..." />
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="p-16 text-center bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl">
            <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-[var(--bg-muted)] flex items-center justify-center text-[var(--text-muted)]">
              <Layers size={24} className="text-brand" />
            </div>
            <h3 className="text-base font-bold text-[var(--text-primary)]">
              {statusFilter === 'Pending' ? 'No Draft Projects Pending Moderation' : 'No Projects Found'}
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-1 max-w-sm mx-auto">
              {statusFilter === 'Pending'
                ? 'All submitted developer projects have been moderated and published.'
                : 'Try clearing your search query or switching filters.'}
            </p>
            {(searchQuery || statusFilter !== 'All' || secondaryFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => { setSearchQuery(''); setStatusFilter('All'); setSecondaryFilter('ALL'); }}
                className="mt-4 px-4 py-2 bg-brand/10 text-brand hover:bg-brand/15 rounded-xl text-xs font-bold cursor-pointer transition-colors"
              >
                Clear All Filters
              </button>
            )}
          </div>
        ) : viewMode === 'table' ? (
          /* Projects Table View: Responsive Display (Mobile Cards on < md + Desktop Data Table on >= md) */
          <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-2xs">
            {/* ── MOBILE CARDS VIEW: (Visible on Mobile < md, Hidden on Desktop) ── */}
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)]/70 px-3 py-2 xl:hidden">
              <p className="text-[11px] text-[var(--text-muted)]">{showAllColumns ? 'Swipe the table to see every column.' : 'Tap a card to view its details.'}</p>
              <button type="button" aria-pressed={showAllColumns} onClick={() => setShowAllColumns((visible) => !visible)}
                className="min-h-11 shrink-0 rounded-lg border border-[var(--border)] px-3 text-xs font-semibold text-brand">
                {showAllColumns ? 'Show cards' : 'Show all columns'}
              </button>
            </div>
            <div className={`${showAllColumns ? 'hidden' : 'block'} xl:hidden divide-y divide-[var(--border)]/70`}>
              {filteredProjects.map((p) => {
                const heroImage = getCardHeroImage(p);

                return (
                  <div
                    key={p._id}
                    onClick={() => { setSelectedProject(p); setProjectDrawerTab('overview'); }}
                    className="listing-mobile-record p-3.5 sm:p-4 hover:bg-[var(--bg-muted)]/35 transition-colors cursor-pointer space-y-3"
                  >
                    {/* Top Row: Thumbnail, Title, ID, Builder & Status */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative w-10 h-10 rounded-xl overflow-hidden bg-[var(--bg-muted)] shrink-0 border border-[var(--border)]">
                          {heroImage ? (
                            <SmoothImage src={heroImage} alt={p.title} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[var(--text-muted)]">
                              <Building size={16} />
                            </div>
                          )}
                          {p.videos?.length > 0 && (
                            <span className="absolute top-0.5 left-0.5 bg-purple-600/90 text-white text-[7px] font-bold px-1 py-0.2 rounded-xs flex items-center gap-0.5 shadow-2xs leading-none">
                              <Play size={5} className="fill-white" />
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-sm text-[var(--text-primary)] hover:text-brand transition-colors [overflow-wrap:anywhere]" title={p.title}>
                            {p.title}
                          </h3>
                          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] mt-0.5 [overflow-wrap:anywhere]">
                            <span className="font-mono font-semibold text-[10.5px] text-brand">{p.id}</span>
                            <span>•</span>
                            <span className="[overflow-wrap:anywhere]">{p.builder}</span>
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 flex flex-col items-end gap-1">
                        {getProjectStatusBadge(p.status, 'xs')}
                      </div>
                    </div>

                    {/* Middle Info Grid */}
                    <div className="grid grid-cols-2 gap-2 text-xs pt-0.5">
                      {/* Location & RERA */}
                      <div className="bg-[var(--bg-muted)]/40 border border-[var(--border)]/60 rounded-lg p-2 min-w-0">
                        <span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-muted)] block">Location</span>
                        <div className="flex items-center gap-1 mt-0.5 [overflow-wrap:anywhere]">
                          <MapPin size={10} className="text-brand shrink-0 opacity-80" />
                          <span className="text-[11px] font-medium text-[var(--text-primary)] [overflow-wrap:anywhere]">{p.location}</span>
                        </div>
                        <span className="text-[9.5px] text-[var(--text-muted)] block font-mono mt-0.5 [overflow-wrap:anywhere]">
                          RERA: {p.reraNumber || 'N/A'}
                        </span>
                      </div>

                      {/* Units & Stage */}
                      <div className="bg-[var(--bg-muted)]/40 border border-[var(--border)]/60 rounded-lg p-2 min-w-0">
                        <span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--text-muted)] block">Inventory</span>
                        <span className="font-semibold text-xs text-[var(--text-primary)] block mt-0.5 [overflow-wrap:anywhere]">
                          {p.units}
                        </span>
                        <span className="text-[9.5px] font-medium text-[var(--text-muted)] block mt-0.5 [overflow-wrap:anywhere]">
                          {p.stage}
                        </span>
                      </div>
                    </div>

                    {/* Investment Score Strip */}
                    <div className="flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-lg bg-[var(--bg-muted)]/30 border border-[var(--border)]/60" onClick={(e) => e.stopPropagation()}>
                      <div
                        onClick={() => openScoreModal(p)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#52c99b]/20 text-[#064e3b] dark:bg-[#1a4a38] dark:text-[#6ee7b7] border border-[#52c99b]/30 hover:scale-105 transition-transform cursor-pointer"
                        title="Click to adjust investment score metrics"
                      >
                        <Sparkles size={11} className="shrink-0" />
                        <span>Score: {p.score || 0}/10</span>
                        <span className="text-[9.5px] opacity-75 font-normal ml-0.5">({p.investmentScore?.grade || 'Good'})</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => openScoreModal(p)}
                        className="text-xs text-brand font-semibold hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles size={11} />
                        <span>Edit Score</span>
                      </button>
                    </div>

                    {/* Action Buttons Grid (2-column layout, zero overflow) */}
                    <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[var(--border)]/50" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => { setSelectedProject(p); setProjectDrawerTab('overview'); }}
                        className="h-11 px-2 rounded-lg text-xs font-semibold bg-[var(--bg-muted)] hover:bg-brand hover:text-white text-[var(--text-secondary)] border border-[var(--border)] transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs active:scale-95"
                        title="Inspect Project"
                      >
                        <Eye size={12} />
                        <span>Inspect Details</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditInventoryModal(p)}
                        className="h-11 px-2 rounded-lg text-xs font-semibold bg-amber-500/10 hover:bg-amber-600 text-amber-700 dark:text-amber-400 hover:text-white border border-amber-500/20 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs active:scale-95"
                        title="Edit Property / Project"
                      >
                        <Pencil size={12} />
                        <span>Edit</span>
                      </button>

                      {/* Sold Out / Relist Actions */}
                      {p.status === 'Published' && !p.isSold && (
                        <button
                          type="button"
                          onClick={() => toggleProjectSoldStatus(p, true)}
                          disabled={isSubmittingAction}
                          className="h-11 px-2 rounded-lg text-xs font-semibold bg-amber-500/10 hover:bg-amber-600 text-amber-700 dark:text-amber-400 hover:text-white border border-amber-500/20 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs active:scale-95 disabled:opacity-50"
                          title="Mark Sold Out"
                        >
                          <Tag size={12} strokeWidth={2.2} />
                          <span>Mark Sold Out</span>
                        </button>
                      )}

                      {(p.status === 'Sold' || p.isSold) && (
                        <button
                          type="button"
                          onClick={() => toggleProjectSoldStatus(p, false)}
                          disabled={isSubmittingAction}
                          className="h-11 px-2 rounded-lg text-xs font-semibold bg-emerald-500/10 hover:bg-emerald-600 text-emerald-700 dark:text-emerald-400 hover:text-white border border-emerald-500/20 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs active:scale-95 disabled:opacity-50"
                          title="Relist Project"
                        >
                          <RotateCcw size={12} />
                          <span>Relist Available</span>
                        </button>
                      )}

                      {p.status !== 'Published' && p.status !== 'Sold' && (
                        <button
                          type="button"
                          onClick={() => updateProjectStatus(p, 'Published')}
                          disabled={isSubmittingAction}
                          className="h-11 px-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs active:scale-95 disabled:opacity-50"
                          title="Publish Live"
                        >
                          <Check size={12} strokeWidth={2.5} />
                          <span>Publish Live</span>
                        </button>
                      )}

                      {p.status !== 'Archived' && (
                        <button
                          type="button"
                          onClick={() => setRejectPrompt({ item: p, type: 'project' })}
                          disabled={isSubmittingAction}
                          className={`h-11 px-2 rounded-lg text-xs font-semibold bg-rose-500/10 hover:bg-rose-600 text-rose-700 dark:text-rose-400 hover:text-white border border-rose-500/20 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs active:scale-95 disabled:opacity-50 ${
                            p.status === 'Published' && !p.isSold ? '' : 'col-span-2'
                          }`}
                          title="Archive Project"
                        >
                          <Ban size={12} strokeWidth={2.5} />
                          <span>Archive Project</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ── DESKTOP DATA TABLE: (Hidden on Mobile < md, Visible on Desktop >= md) ── */}
            <div role="region" aria-label="All listing table columns" tabIndex={0} className={`${showAllColumns ? 'block' : 'hidden'} xl:block w-full max-w-full overflow-x-auto overscroll-x-contain custom-scrollbar focus-visible:outline-2 focus-visible:outline-brand`}>
              <table className="listing-data-table w-full text-left border-collapse table-fixed min-w-[1000px]">
                <colgroup>
                  <col className="w-[25%]" />
                  <col className="w-[16%]" />
                  <col className="w-[13%]" />
                  <col className="w-[17%]" />
                  <col className="w-[11%]" />
                  <col className="w-[18%]" />
                </colgroup>
                <thead className="bg-[var(--bg-muted)]/40 text-[var(--text-muted)] uppercase text-[9.5px] font-bold tracking-wider border-b border-[var(--border)] select-none whitespace-nowrap">
                  <tr>
                    <th scope="col">Project Title / ID</th>
                    <th scope="col">Location</th>
                    <th scope="col">Inventory & Stage</th>
                    <th scope="col">Investment Score</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="py-2.5 pl-2 pr-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]/60 text-xs">
                  {filteredProjects.map((p) => {
                    const heroImage = p.photos?.[0] || p.gallery?.[0]?.url;

                    return (
                      <tr
                        key={p._id}
                        onClick={() => { setSelectedProject(p); setProjectDrawerTab('overview'); }}
                        className="hover:bg-[var(--bg-muted)]/35 transition-colors cursor-pointer group"
                      >
                        {/* Column 1: Thumbnail & Project Info */}
                        <td className="listing-data-cell">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="relative w-8 h-8 rounded-lg min-w-0 bg-[var(--bg-muted)] shrink-0 border border-[var(--border)]">
                              {heroImage ? (
                                <SmoothImage src={heroImage} alt={p.title} className="w-full h-full object-cover" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[var(--text-muted)]">
                                  <Building size={14} />
                                </div>
                              )}
                              {p.videos?.length > 0 && (
                                <span className="absolute top-0.5 left-0.5 bg-purple-600/90 text-white text-[7px] font-bold px-1 py-0.2 rounded-xs flex items-center gap-0.5 shadow-2xs leading-none">
                                  <Play size={5} className="fill-white" />
                                </span>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-semibold text-xs text-[var(--text-primary)] group-hover:text-brand transition-colors [overflow-wrap:anywhere]" title={p.title}>
                                  {p.title}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--text-muted)] [overflow-wrap:anywhere] font-mono mt-0.5 leading-tight">
                                <span className="text-brand font-semibold">{p.id}</span>
                                <span className="text-[var(--border)] font-sans">•</span>
                                <span className="font-sans [overflow-wrap:anywhere] text-[var(--text-muted)]">{p.builder}</span>
                                {p.itemType === 'property' && p.keyHandover && (
                                  <span className="inline-flex items-center gap-0.5 font-sans font-bold text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 shrink-0">
                                    <Key size={8} /> Key Ready
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Column 2: Location */}
                        <td className="listing-data-cell">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 text-xs font-medium text-[var(--text-primary)] [overflow-wrap:anywhere]">
                              <MapPin size={11} className="text-brand shrink-0 opacity-80" />
                              <span className="[overflow-wrap:anywhere]">{p.location}</span>
                            </div>
                            <span className="text-[10px] text-[var(--text-muted)] block pl-3.5 [overflow-wrap:anywhere] leading-tight mt-0.5 font-mono">
                              RERA: {p.reraNumber || 'N/A'}
                            </span>
                          </div>
                        </td>

                        {/* Column 3: Inventory & Stage */}
                        <td className="listing-data-cell">
                          <span className="font-semibold text-xs text-[var(--text-primary)] block leading-tight">
                            {p.units}
                          </span>
                          <span className="text-[9.5px] font-medium text-[var(--text-muted)] block mt-0.5">
                            {p.stage}
                          </span>
                        </td>

                        {/* Column 4: Investment Score */}
                        <td className="listing-data-cell">
                          <div
                            onClick={(e) => { e.stopPropagation(); openScoreModal(p); }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#52c99b]/20 text-[#064e3b] dark:bg-[#1a4a38] dark:text-[#6ee7b7] border border-[#52c99b]/30 hover:scale-105 transition-transform cursor-pointer"
                            title="Click to adjust investment score metrics"
                          >
                            <Sparkles size={10} className="shrink-0" />
                            <span>{p.score || 0} / 10</span>
                            <span className="text-[9px] opacity-75 font-normal ml-0.5">({p.investmentScore?.grade || 'Good'})</span>
                          </div>
                        </td>

                        {/* Column 5: Status */}
                        <td className="listing-data-cell">
                          {getProjectStatusBadge(p.status, 'xs')}
                        </td>

                        {/* Column 6: Actions */}
                        <td className="listing-data-cell">
                          <div className="listing-row-actions" onClick={(e) => e.stopPropagation()}>
                            <button
                              type="button"
                              onClick={() => { setSelectedProject(p); setProjectDrawerTab('overview'); }}
                              className="w-7 h-7 rounded-lg flex items-center justify-center bg-[var(--bg-muted)]/70 hover:bg-brand hover:text-white text-[var(--text-secondary)] border border-[var(--border)] transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95"
                              title="Inspect Project"
                            >
                              <Eye size={12} />
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditInventoryModal(p)}
                              className="w-7 h-7 rounded-lg flex items-center justify-center bg-amber-500/10 hover:bg-amber-600 text-amber-700 dark:text-amber-400 hover:text-white border border-amber-500/20 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95"
                              title="Edit Listing / Project Details"
                            >
                              <Pencil size={12} />
                            </button>

                            <button
                              type="button"
                              onClick={() => openScoreModal(p)}
                              className="w-7 h-7 rounded-lg flex items-center justify-center bg-emerald-500/10 hover:bg-emerald-600 text-emerald-700 dark:text-emerald-400 hover:text-white border border-emerald-500/20 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95"
                              title="Edit Investment Score"
                            >
                              <Sparkles size={11} />
                            </button>

                            {/* Sold Out / Relist Actions */}
                            {p.status === 'Published' && !p.isSold && (
                              <button
                                type="button"
                                onClick={() => toggleProjectSoldStatus(p, true)}
                                disabled={isSubmittingAction}
                                className="w-7 h-7 rounded-lg flex items-center justify-center bg-amber-500/10 hover:bg-amber-600 text-amber-700 dark:text-amber-400 hover:text-white border border-amber-500/20 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95 disabled:opacity-50"
                                title="Mark Project as Sold Out"
                              >
                                <Tag size={11} strokeWidth={2.2} />
                              </button>
                            )}

                            {(p.status === 'Sold' || p.isSold) && (
                              <button
                                type="button"
                                onClick={() => toggleProjectSoldStatus(p, false)}
                                disabled={isSubmittingAction}
                                className="w-7 h-7 rounded-lg flex items-center justify-center bg-emerald-500/10 hover:bg-emerald-600 text-emerald-700 dark:text-emerald-400 hover:text-white border border-emerald-500/20 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95 disabled:opacity-50"
                                title="Relist Project as Available"
                              >
                                <RotateCcw size={11} />
                              </button>
                            )}

                            {p.status !== 'Published' && p.status !== 'Sold' && (
                              <button
                                type="button"
                                onClick={() => updateProjectStatus(p, 'Published')}
                                disabled={isSubmittingAction}
                                className="w-7 h-7 rounded-lg flex items-center justify-center bg-emerald-500/10 hover:bg-emerald-600 text-emerald-700 dark:text-emerald-400 hover:text-white border border-emerald-500/20 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95 disabled:opacity-50"
                                title="Publish Project Live"
                              >
                                <Check size={11} strokeWidth={2.5} />
                              </button>
                            )}

                            {p.status !== 'Archived' && (
                              <button
                                type="button"
                                onClick={() => setRejectPrompt({ item: p, type: 'project' })}
                                disabled={isSubmittingAction}
                                className="w-7 h-7 rounded-lg flex items-center justify-center bg-rose-500/10 hover:bg-rose-600 text-rose-700 dark:text-rose-400 hover:text-white border border-rose-500/20 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95 disabled:opacity-50"
                                title="Suspend or Archive Project"
                              >
                                <Ban size={11} strokeWidth={2.5} />
                              </button>
                            )}

                            {p.itemType === 'project' && (
                              <button
                                type="button"
                                onClick={() => setDeleteConfirm({ item: p, type: 'project' })}
                                disabled={isSubmittingAction}
                                className="w-7 h-7 rounded-lg flex items-center justify-center bg-rose-500/10 hover:bg-rose-600 text-rose-700 dark:text-rose-400 hover:text-white border border-rose-500/20 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95 disabled:opacity-50"
                                title="Delete Project"
                                aria-label={`Delete ${p.title}`}
                              >
                                <Trash2 size={11} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-3.5 py-2 border-t border-[var(--border)] bg-[var(--bg-muted)]/20 flex items-center justify-between text-[11px] text-[var(--text-muted)] select-none">
              <span>Showing <span className="font-semibold text-[var(--text-primary)]">{filteredProjects.length}</span> of {projects.length} developer projects</span>
              <span>Project moderation inventory</span>
            </div>
          </div>
        ) : (
          /* Projects Grid View: Modern Responsive Cards */
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3.5">
            {filteredProjects.map((p) => {
              const heroImage = getCardHeroImage(p);

              return (
                <div
                  key={p._id}
                  onClick={() => { setSelectedProject(p); setProjectDrawerTab('overview'); }}
                  className="bg-[var(--bg-surface)] border border-[var(--border)] hover:border-brand/40 rounded-2xl overflow-hidden shadow-2xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group"
                >
                  <div>
                    {/* Media Thumbnail */}
                    <div className="relative h-32 w-full bg-[var(--bg-muted)] overflow-hidden">
                      {heroImage ? (
                        <SmoothImage src={heroImage} alt={p.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[var(--text-muted)]">
                          <Building size={24} />
                        </div>
                      )}

                      {/* Status Badge Overlay */}
                      <div className="absolute top-2 right-2">
                        {getProjectStatusBadge(p.status, 'xs')}
                      </div>

                      {/* Video Count Overlay */}
                      {p.videos?.length > 0 && (
                        <span className="absolute bottom-2 left-2 bg-purple-600/90 text-white text-[9px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shadow-md">
                          <Play size={8} className="fill-white" /> {p.videos.length} Videos
                        </span>
                      )}
                    </div>

                    {/* Content */}
                    <div className="p-3.5">
                      <h3 className="font-bold text-xs text-[var(--text-primary)] group-hover:text-brand transition-colors truncate" title={p.title}>
                        {p.title}
                      </h3>
                      <p className="text-[10px] text-[var(--text-muted)] font-mono mt-0.5">{p.id} • {p.builder}</p>

                      <p className="text-[11px] text-[var(--text-muted)] flex items-center gap-1 mt-1.5 truncate">
                        <MapPin size={11} className="shrink-0 text-brand" /> {p.location}
                      </p>

                      <div className="flex items-center justify-between gap-1 mt-3 pt-2.5 border-t border-[var(--border)]/60 text-[10px]">
                        <span className="font-semibold text-[var(--text-primary)]">{p.units}</span>
                        <span className="text-[var(--text-muted)]">{p.stage}</span>
                      </div>
                      {renderBhkPlanChips(p)}
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="p-3 bg-[var(--bg-muted)]/30 border-t border-[var(--border)] flex items-center justify-between gap-2" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => openScoreModal(p)}
                      className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 transition-colors cursor-pointer"
                    >
                      <Sparkles size={11} /> Score ({p.score})
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditInventoryModal(p)}
                        className="px-2.5 py-1 bg-amber-500/10 hover:bg-amber-600 text-amber-700 dark:text-amber-400 hover:text-white border border-amber-500/20 rounded-lg text-[10.5px] font-semibold transition-all cursor-pointer inline-flex items-center gap-1"
                        title="Edit Property / Project"
                      >
                        <Pencil size={10} /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => { setSelectedProject(p); setProjectDrawerTab('overview'); }}
                        className="px-2.5 py-1 bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] border border-[var(--border)] text-[var(--text-primary)] rounded-lg text-[10.5px] font-semibold transition-all cursor-pointer"
                      >
                        Moderate
                      </button>
                      {p.itemType === 'project' && (
                        <button
                          type="button"
                          onClick={() => setDeleteConfirm({ item: p, type: 'project' })}
                          disabled={isSubmittingAction}
                          className="px-2.5 py-1 bg-rose-500/10 hover:bg-rose-600 text-rose-700 dark:text-rose-400 hover:text-white border border-rose-500/20 rounded-lg text-[10.5px] font-semibold transition-all cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
                          title="Delete Project"
                          aria-label={`Delete ${p.title}`}
                        >
                          <Trash2 size={10} /> Delete
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* ── 08. BUILDER REVIEW & AUDIT DRAWER (Slide-Over Panel) ── */}
      {selectedBuilder && (
        createPortal((<div className="listing-viewport-overlay fixed inset-0 bg-black/60 backdrop-blur-xs z-[60] flex items-center justify-end">
          <div className="bg-[var(--bg-surface)] text-[var(--text-primary)] h-dvh max-w-xl sm:max-w-2xl w-full min-w-0 shadow-2xl sm:border-l border-[var(--border)] flex flex-col justify-between animate-slide-left">
            {/* Drawer Top Header (Mobile-Responsive: stacked rows < sm, inline >= sm) */}
            <div className="p-3.5 sm:p-5 border-b border-[var(--border)] flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 sm:gap-3 shrink-0">
              <div className="flex items-start justify-between gap-2.5 min-w-0 w-full sm:flex-1">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                  <div className="relative w-10 h-10 sm:w-12 sm:h-12 rounded-xl overflow-hidden bg-[var(--bg-muted)] shrink-0 border border-[var(--border)] flex items-center justify-center">
                    {selectedBuilder.builderDocs?.companyLogo ? (
                      <img src={selectedBuilder.builderDocs.companyLogo} alt={selectedBuilder.name} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-brand/15 text-brand font-black text-xs sm:text-sm flex items-center justify-center">
                        {selectedBuilder.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center flex-wrap gap-1.5">
                      <span className="font-mono text-[11px] sm:text-xs font-bold text-brand">{selectedBuilder.id}</span>
                      {getBuilderStatusBadge(selectedBuilder.status, 'xs')}
                      {selectedBuilder.status === 'Approved' && (
                        <button
                          type="button"
                          onClick={(e) => handleToggleDeveloperLive(selectedBuilder, e)}
                          disabled={togglingLiveId === selectedBuilder._id}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] sm:text-[10px] font-bold tracking-tight transition-all cursor-pointer border shadow-2xs whitespace-nowrap ${
                            selectedBuilder.isLive
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500 hover:text-white'
                              : 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400 border-zinc-500/30 hover:bg-brand hover:text-white hover:border-brand'
                          }`}
                          title={selectedBuilder.isLive ? 'Live on app screen. Click to revoke permission.' : 'Hidden from app screen. Click to grant screen permission.'}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${selectedBuilder.isLive ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-400'}`} />
                          <span>{togglingLiveId === selectedBuilder._id ? 'Updating...' : selectedBuilder.isLive ? 'Screen: ON' : 'Screen: OFF'}</span>
                        </button>
                      )}
                    </div>
                    <h2 className="text-sm sm:text-base font-bold text-[var(--text-primary)] mt-0.5 truncate" title={selectedBuilder.companyName}>
                      {selectedBuilder.companyName}
                    </h2>
                    <p className="text-[11px] text-[var(--text-muted)] flex items-center gap-1 mt-0.5 truncate">
                      <MapPin size={11} className="text-brand shrink-0" /> <span className="truncate">{selectedBuilder.cityOfOperation}</span> • Applied {getRelativeTime(selectedBuilder.createdAt)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedBuilder(null)}
                  className="sm:hidden p-1.5 rounded-xl bg-[var(--bg-muted)] hover:bg-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all cursor-pointer shrink-0"
                  title="Close Drawer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="flex items-center flex-wrap gap-1.5 w-full sm:w-auto sm:justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => openAddListingModal(selectedBuilder)}
                  className="px-2.5 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-600 text-emerald-700 dark:text-emerald-400 hover:text-white border border-emerald-500/25 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                  title="Add Property / Project under this Builder"
                >
                  <Plus size={13} strokeWidth={2.5} />
                  <span>Add Listing</span>
                </button>
                <button
                  type="button"
                  onClick={() => openEditBuilderModal(selectedBuilder)}
                  className="px-2.5 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-600 text-amber-700 dark:text-amber-400 hover:text-white border border-amber-500/25 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                  title="Edit Builder Profile"
                >
                  <Pencil size={13} />
                  <span>Edit Builder</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedBuilder(null)}
                  className="hidden sm:flex p-1.5 rounded-xl bg-[var(--bg-muted)] hover:bg-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all cursor-pointer"
                  title="Close Drawer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Drawer Tabs (Horizontal scroll on < sm so labels never truncate) */}
            <div className="flex items-center gap-3 sm:gap-5 px-3.5 sm:px-5 border-b border-[var(--border)] text-xs font-semibold select-none bg-[var(--bg-muted)]/15 overflow-x-auto no-scrollbar shrink-0">
              {[
                { key: 'overview', label: 'Overview', icon: Building2 },
                {
                  key: 'properties',
                  label: 'Projects',
                  count: selectedBuilderListings?.all?.length || 0,
                  icon: Layers
                },
                { key: 'docs', label: 'Documents', icon: FileCheck },
                { key: 'credentials', label: 'Admin', icon: ShieldCheck }
              ].map((tab) => {
                const IconComponent = tab.icon;
                const isActive = builderDrawerTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setBuilderDrawerTab(tab.key)}
                    className={`py-2.5 sm:py-3 px-1 border-b-2 transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'border-brand text-brand font-bold'
                        : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border)]'
                    }`}
                  >
                    <IconComponent size={14} className={isActive ? 'text-brand shrink-0' : 'text-[var(--text-muted)] shrink-0'} />
                    <span>{tab.label}</span>
                    {typeof tab.count === 'number' && (
                      <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold shrink-0 ${
                        isActive ? 'bg-brand/15 text-brand' : 'bg-[var(--bg-muted)] text-[var(--text-muted)]'
                      }`}>
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Drawer Scrollable Content */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain overflow-x-hidden p-3.5 sm:p-5 space-y-4">
              {/* Pending Action Banner in Drawer */}
              {selectedBuilder.status === 'Pending' && (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-300">
                  <ShieldAlert size={16} className="text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <strong className="font-bold block">Developer Application Under Audit</strong>
                    <p className="text-[11px] opacity-90 mt-0.5 leading-relaxed">
                      Cross check the uploaded RERA certificate and company PAN card against the legal entity name before authorizing developer privileges.
                    </p>
                  </div>
                </div>
              )}

              {builderDrawerTab === 'overview' && (
                <div className="space-y-4">
                  {/* Credentials Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
                    {/* Experience */}
                    <div className="p-3 rounded-2xl bg-[var(--bg-muted)]/35 border border-[var(--border)] flex flex-col justify-between min-h-[76px] transition-all hover:border-brand/40">
                      <div className="flex items-center justify-between text-[var(--text-muted)]">
                        <span className="text-[9.5px] font-bold uppercase tracking-wider">Experience</span>
                        <Clock size={13} className="text-brand/70" />
                      </div>
                      <div className="mt-2">
                        <strong className="text-xs sm:text-sm font-bold text-[var(--text-primary)] block truncate">
                          {selectedBuilder.yearsInBusinessText}
                        </strong>
                      </div>
                    </div>

                    {/* Delivered */}
                    <div className="p-3 rounded-2xl bg-[var(--bg-muted)]/35 border border-[var(--border)] flex flex-col justify-between min-h-[76px] transition-all hover:border-brand/40">
                      <div className="flex items-center justify-between text-[var(--text-muted)]">
                        <span className="text-[9.5px] font-bold uppercase tracking-wider">Delivered</span>
                        <Building2 size={13} className="text-brand/70" />
                      </div>
                      <div className="mt-2">
                        <strong className="text-xs sm:text-sm font-bold text-[var(--text-primary)] block truncate">
                          {selectedBuilder.delivered} Projects
                        </strong>
                      </div>
                    </div>

                    {/* ISO Certified */}
                    <div className="p-3 rounded-2xl bg-[var(--bg-muted)]/35 border border-[var(--border)] flex flex-col justify-between min-h-[76px] transition-all hover:border-brand/40">
                      <div className="flex items-center justify-between text-[var(--text-muted)]">
                        <span className="text-[9.5px] font-bold uppercase tracking-wider">ISO Certified</span>
                        <Award size={13} className={selectedBuilder.isIsoCertified ? 'text-emerald-500' : 'text-[var(--text-muted)]'} />
                      </div>
                      <div className="mt-2">
                        {selectedBuilder.isIsoCertified ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 size={13} /> ISO Compliant
                          </span>
                        ) : (
                          <span className="text-xs font-semibold text-[var(--text-muted)]">
                            Not Certified
                          </span>
                        )}
                      </div>
                    </div>

                    {/* App Priority Rank */}
                    <div className="p-3 rounded-2xl bg-[var(--bg-muted)]/35 border border-[var(--border)] flex flex-col justify-between min-h-[76px] transition-all hover:border-brand/40">
                      <div className="flex items-center justify-between text-[var(--text-muted)]">
                        <span className="text-[9.5px] font-bold uppercase tracking-wider">App Priority</span>
                        <span className="text-[9px] font-black text-amber-500">
                          {selectedBuilder.priority > 0 ? `#${selectedBuilder.priority}` : 'Default'}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center gap-1.5">
                        <input
                          type="number"
                          min="0"
                          max="999"
                          defaultValue={selectedBuilder.priority || 0}
                          key={`drw-prio-${selectedBuilder._id}-${selectedBuilder.priority}`}
                          onBlur={(e) => {
                            const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                            if (val !== (selectedBuilder.priority || 0)) {
                              handleSavePriority(selectedBuilder, val, e.target);
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') e.target.blur();
                          }}
                          className="w-12 h-6 text-center font-bold text-xs rounded-md border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
                          title="Priority Rank (1 = Top position on mobile app screen)"
                        />
                        <span className="text-[10px] text-[var(--text-muted)]">Rank</span>
                      </div>
                    </div>

                    {/* Risk Rating */}
                    <div className="p-3 rounded-2xl bg-[var(--bg-muted)]/35 border border-[var(--border)] flex flex-col justify-between min-h-[76px] transition-all hover:border-brand/40">
                      <div className="flex items-center justify-between text-[var(--text-muted)]">
                        <span className="text-[9.5px] font-bold uppercase tracking-wider">Risk Rating</span>
                        <ShieldCheck size={13} className={
                          selectedBuilder.status === 'Approved'
                            ? 'text-emerald-500'
                            : selectedBuilder.status === 'Pending'
                            ? 'text-amber-500'
                            : 'text-rose-500'
                        } />
                      </div>
                      <div className="mt-2">
                        {(() => {
                          const raw = selectedBuilder.internalRiskRating || 'Tier-1 A+';
                          const isApproved = selectedBuilder.status === 'Approved' || raw.includes('Tier-1');
                          const isPending = selectedBuilder.status === 'Pending' || raw.includes('Tier-2');
                          const mainText = raw.replace(/\s*\(.*?\)/, '').trim();
                          const subBadge = raw.match(/\((.*?)\)/)?.[1] || (isApproved ? 'Verified' : isPending ? 'Audit' : 'Watchlist');

                          return (
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`text-xs font-bold ${
                                isApproved
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : isPending
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}>
                                {mainText}
                              </span>
                              <span className={`text-[8.5px] font-bold px-1.5 py-0.2 rounded-full uppercase ${
                                isApproved
                                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20'
                                  : isPending
                                  ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20'
                                  : 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20'
                              }`}>
                                {subBadge}
                              </span>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  </div>

                  {/* Corporate Address */}
                  <div className="p-4 rounded-2xl bg-[var(--bg-muted)]/30 border border-[var(--border)]">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-brand/10 text-brand flex items-center justify-center shrink-0 mt-0.5">
                          <MapPin size={16} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                              Registered Corporate Office
                            </span>
                            <span className="px-1.5 py-0.2 rounded-full text-[9px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                              HQ Verified
                            </span>
                          </div>
                          <p className="text-xs font-medium text-[var(--text-primary)] leading-relaxed mt-1">
                            {formatCleanAddress(selectedBuilder.corporateAddress)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(selectedBuilder.corporateAddress, 'Corporate Address')}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-brand hover:bg-[var(--bg-muted)] transition-colors shrink-0 cursor-pointer"
                        title="Copy Address"
                      >
                        <Copy size={13} />
                      </button>
                    </div>
                  </div>

                  {/* Bio */}
                  {selectedBuilder.bio && (
                    <div className="p-4 rounded-2xl bg-[var(--bg-muted)]/30 border border-[var(--border)] space-y-1.5">
                      <div className="flex items-center gap-2">
                        <FileText size={14} className="text-brand" />
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                          Company Overview
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed pl-5">
                        {selectedBuilder.bio}
                      </p>
                    </div>
                  )}

                  {/* Trust Rating Bar */}
                  <div className="p-4 rounded-2xl bg-[var(--bg-muted)]/30 border border-[var(--border)] space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                          selectedBuilder.trust >= 80
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : selectedBuilder.trust >= 50
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                            : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                        }`}>
                          <ShieldCheck size={16} />
                        </div>
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] block">
                            Trust Score Assessment
                          </span>
                          <span className="text-xs font-semibold text-[var(--text-secondary)]">
                            {selectedBuilder.trust >= 90
                              ? 'Tier-1 Elite • High Reliability'
                              : selectedBuilder.trust >= 70
                              ? 'Good Standing • Compliant Developer'
                              : selectedBuilder.trust >= 50
                              ? 'Moderate Audit • Standard Verification'
                              : 'High Risk • Review Required'}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className={`text-base font-black ${
                          selectedBuilder.trust >= 80
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : selectedBuilder.trust >= 50
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}>
                          {selectedBuilder.trust}%
                        </span>
                        <span className="text-[10px] text-[var(--text-muted)] block font-medium">Confidence</span>
                      </div>
                    </div>

                    <div className="w-full h-2 rounded-full bg-[var(--border)] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          selectedBuilder.trust >= 80
                            ? 'bg-emerald-500'
                            : selectedBuilder.trust >= 50
                            ? 'bg-amber-500'
                            : 'bg-rose-500'
                        }`}
                        style={{ width: `${selectedBuilder.trust}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {builderDrawerTab === 'properties' && (
                <div className="space-y-4">
                  {/* Sub-Filter Type Pills */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center p-0.5 bg-[var(--bg-muted)] rounded-xl border border-[var(--border)] text-xs">
                      {[
                        { key: 'ALL', label: `All (${selectedBuilderListings?.all?.length || 0})` },
                        { key: 'PROPERTIES', label: `Properties (${selectedBuilderListings?.properties?.length || 0})` },
                        { key: 'PROJECTS', label: `Projects (${selectedBuilderListings?.projects?.length || 0})` }
                      ].map((sub) => (
                        <button
                          key={sub.key}
                          type="button"
                          onClick={() => setDrawerInventoryType(sub.key)}
                          className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                            drawerInventoryType === sub.key
                              ? 'bg-[var(--bg-surface)] text-brand shadow-2xs font-bold'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {sub.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-[var(--text-muted)] font-medium">
                        Showing {displayedDrawerListings.length} items
                      </span>
                      <button
                        type="button"
                        onClick={() => openAddListingModal(selectedBuilder, drawerInventoryType === 'PROPERTIES' ? 'property' : 'project')}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer shadow-2xs transition-all active:scale-95"
                      >
                        <Plus size={12} strokeWidth={2.5} />
                        <span>Add Listing</span>
                      </button>
                    </div>
                  </div>

                  {/* Listings List or Empty State */}
                  {displayedDrawerListings.length === 0 ? (
                    <div className="py-12 px-4 text-center rounded-2xl bg-[var(--bg-muted)]/30 border border-dashed border-[var(--border)]">
                      <div className="w-12 h-12 rounded-xl bg-[var(--bg-muted)] flex items-center justify-center mx-auto text-[var(--text-muted)] mb-3">
                        <Building2 size={22} />
                      </div>
                      <h4 className="text-sm font-bold text-[var(--text-primary)]">No Listings Found</h4>
                      <p className="text-xs text-[var(--text-muted)] mt-1 max-w-xs mx-auto">
                        This builder has not submitted any properties or developer projects matching this filter.
                      </p>
                      <button
                        type="button"
                        onClick={() => openAddListingModal(selectedBuilder, drawerInventoryType === 'PROPERTIES' ? 'property' : 'project')}
                        className="mt-4 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs transition-all active:scale-95"
                      >
                        <Plus size={14} strokeWidth={2.5} />
                        <span>Add Property / Project</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {displayedDrawerListings.map((item) => (
                        <div
                          key={item._id || item.id}
                          onClick={() => handleOpenListing(item)}
                          className="p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border)] hover:border-brand/60 hover:shadow-md transition-all shadow-2xs space-y-3 group cursor-pointer"
                          title={`Click to view ${item.itemType === 'project' ? 'project' : 'property'} details in Approvals`}
                        >
                          <div className="flex items-start gap-3">
                            {/* Media Thumbnail */}
                            <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-[var(--bg-muted)] shrink-0 border border-[var(--border)]">
                              {getCardHeroImage(item) ? (
                                <SmoothImage src={getCardHeroImage(item)} alt={item.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[var(--text-muted)]">
                                  {item.itemType === 'project' ? <Building size={22} /> : <Home size={22} />}
                                </div>
                              )}
                              <span
                                className={`absolute bottom-1 left-1 text-[8px] font-bold px-1.5 py-0.2 rounded uppercase tracking-wider ${
                                  item.itemType === 'project'
                                    ? 'bg-purple-600 text-white'
                                    : 'bg-brand text-white'
                                }`}
                              >
                                {item.itemType === 'project' ? 'Project' : 'Property'}
                              </span>
                            </div>

                            {/* Details */}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-[10.5px] font-bold text-brand flex items-center gap-1">
                                  {item.id}
                                  <ExternalLink size={10} className="opacity-0 group-hover:opacity-100 transition-opacity text-brand shrink-0" />
                                </span>
                                {item.itemType === 'project'
                                  ? getProjectStatusBadge(item.status, 'xs')
                                  : getBuilderStatusBadge(
                                      item.approvalStatus === 'approved'
                                        ? 'Approved'
                                        : item.approvalStatus === 'rejected'
                                        ? 'Rejected'
                                        : 'Pending',
                                      'xs'
                                    )}
                              </div>
                              <h4 className="text-xs font-bold text-[var(--text-primary)] group-hover:text-brand transition-colors truncate mt-0.5" title={item.title}>
                                {item.title}
                              </h4>
                              <div className="flex items-center gap-1 text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                                <MapPin size={11} className="text-brand shrink-0" />
                                <span className="truncate">{item.location}</span>
                              </div>
                                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                                    {item.priceDisplay || (item.price ? formatCurrency(item.price) : 'Price on Request')}
                                  </span>
                                  <span className="text-[10px] text-[var(--text-muted)]">• {item.units}</span>
                                  {item.stage && (
                                    <span className="text-[10px] text-[var(--text-muted)] truncate">• {item.stage}</span>
                                  )}
                                  {item.itemType === 'property' && item.keyHandover && (
                                    <span className="inline-flex items-center gap-0.5 text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                                      <Key size={9} /> Key Handover Ready
                                    </span>
                                  )}
                                </div>
                              {renderBhkPlanChips(item)}
                            </div>
                          </div>

                          {/* Footer Actions */}
                          <div className="pt-2.5 border-t border-[var(--border)] flex items-center justify-between gap-2">
                            <span className="text-[10px] text-[var(--text-muted)]">
                              {item.category} • {item.propertyType || 'Residential'}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                onClick={() => openEditInventoryModal(item)}
                                className="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-600 text-amber-700 dark:text-amber-400 hover:text-white border border-amber-500/20 text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer"
                                title={`Edit ${item.itemType === 'project' ? 'Project' : 'Property'}`}
                              >
                                <Pencil size={11} />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenListing(item)}
                                className="px-2.5 py-1 rounded-lg bg-brand/10 hover:bg-brand text-brand hover:text-white text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer"
                                title="Review and moderate in Approvals console"
                              >
                                <ShieldCheck size={12} />
                                <span>Review in Approvals</span>
                              </button>
                              {item.itemType === 'project' && (
                                <button
                                  type="button"
                                  onClick={() => { setSelectedProject(item); setProjectDrawerTab('overview'); }}
                                  className="px-2.5 py-1 rounded-lg bg-[var(--bg-muted)] hover:bg-[var(--border)] text-[var(--text-secondary)] text-[11px] font-semibold transition-colors flex items-center gap-1 cursor-pointer"
                                  title="Inspect project details"
                                >
                                  <Eye size={12} />
                                  <span>Inspect</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {builderDrawerTab === 'docs' && (
                <div className="space-y-4">
                  {/* RERA License Audit Box */}
                  <div className="p-4 rounded-2xl bg-[var(--bg-muted)]/40 border border-[var(--border)] space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <FileCheck size={16} className="text-emerald-500" />
                        <span className="text-xs font-bold text-[var(--text-primary)]">RERA License Registration</span>
                      </div>
                      {selectedBuilder.hasReraDoc ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#52c99b]/20 text-[#064e3b] dark:text-[#6ee7b7]">
                          Proof Attached
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                          Missing Document
                        </span>
                      )}
                    </div>

                    <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] flex items-center justify-between">
                      <div>
                        <span className="text-[9px] uppercase font-bold text-[var(--text-muted)] block">RERA Number</span>
                        <span className="font-mono font-bold text-xs text-[var(--text-primary)]">{selectedBuilder.rera}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(selectedBuilder.rera, 'RERA Number')}
                        className="p-1 text-[var(--text-muted)] hover:text-brand cursor-pointer"
                        title="Copy"
                      >
                        <Copy size={12} />
                      </button>
                    </div>

                    {selectedBuilder.hasReraDoc && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => openDocumentPreview(selectedBuilder.builderDocs.reraCertificate, `RERA Certificate - ${selectedBuilder.companyName}`)}
                          className="flex-1 py-2 px-3 bg-brand/10 hover:bg-brand/20 text-brand rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Eye size={13} /> Full Screen Preview
                        </button>
                        <a
                          href={selectedBuilder.builderDocs.reraCertificate}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="py-2 px-3 border border-[var(--border)] hover:bg-[var(--bg-muted)] text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-xl text-xs font-bold transition-all flex items-center justify-center cursor-pointer"
                          title="Open Original"
                        >
                          <ExternalLink size={13} />
                        </a>
                      </div>
                    )}
                  </div>

                  {/* PAN Card Audit Box */}
                  <div className="p-4 rounded-2xl bg-[var(--bg-muted)]/40 border border-[var(--border)] space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <FileText size={16} className="text-blue-500" />
                        <span className="text-xs font-bold text-[var(--text-primary)]">Company PAN Card & GSTIN</span>
                      </div>
                      {selectedBuilder.hasPanDoc ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-700 dark:text-blue-300">
                          Proof Attached
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                          Missing Document
                        </span>
                      )}
                    </div>

                    <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] flex items-center justify-between">
                      <div>
                        <span className="text-[9px] uppercase font-bold text-[var(--text-muted)] block">GSTIN Registration</span>
                        <span className="font-mono font-bold text-xs text-[var(--text-primary)]">{selectedBuilder.gstin}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(selectedBuilder.gstin, 'GSTIN')}
                        className="p-1 text-[var(--text-muted)] hover:text-brand cursor-pointer"
                        title="Copy"
                      >
                        <Copy size={12} />
                      </button>
                    </div>

                    {selectedBuilder.hasPanDoc && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => openDocumentPreview(selectedBuilder.builderDocs.panCard, `PAN Card - ${selectedBuilder.companyName}`)}
                          className="flex-1 py-2 px-3 bg-blue-500/10 hover:bg-blue-500/20 text-blue-700 dark:text-blue-400 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Eye size={13} /> Full Screen Preview
                        </button>
                        <a
                          href={selectedBuilder.builderDocs.panCard}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="py-2 px-3 border border-[var(--border)] hover:bg-[var(--bg-muted)] text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-xl text-xs font-bold transition-all flex items-center justify-center cursor-pointer"
                          title="Open Original"
                        >
                          <ExternalLink size={13} />
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Company Logo / Brand Mark Box */}
                  <div className="p-4 rounded-2xl bg-[var(--bg-muted)]/40 border border-[var(--border)] space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Building2 size={16} className="text-brand" />
                        <span className="text-xs font-bold text-[var(--text-primary)]">Company Logo / Brand Mark</span>
                      </div>
                      {selectedBuilder.builderDocs?.companyLogo ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#52c99b]/20 text-[#064e3b] dark:text-[#6ee7b7]">
                          Uploaded
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--bg-muted)] text-[var(--text-muted)]">
                          Not Uploaded
                        </span>
                      )}
                    </div>

                    {selectedBuilder.builderDocs?.companyLogo ? (
                      <>
                        <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] flex items-center gap-3">
                          <img
                            src={selectedBuilder.builderDocs.companyLogo}
                            alt={`${selectedBuilder.companyName} Logo`}
                            className="w-12 h-12 rounded-xl object-cover border border-[var(--border)] shrink-0"
                          />
                          <div className="min-w-0">
                            <span className="text-[10px] uppercase font-bold text-[var(--text-muted)] block">Brand Mark</span>
                            <span className="text-xs font-semibold text-[var(--text-primary)] truncate block">
                              {selectedBuilder.companyName}
                            </span>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => openDocumentPreview(selectedBuilder.builderDocs.companyLogo, `Company Logo - ${selectedBuilder.companyName}`)}
                            className="flex-1 py-2 px-3 bg-brand/10 hover:bg-brand/20 text-brand rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Eye size={13} /> Full Screen Preview
                          </button>
                          <a
                            href={selectedBuilder.builderDocs.companyLogo}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="py-2 px-3 border border-[var(--border)] hover:bg-[var(--bg-muted)] text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-xl text-xs font-bold transition-all flex items-center justify-center cursor-pointer"
                            title="Open Original"
                          >
                            <ExternalLink size={13} />
                          </a>
                        </div>
                      </>
                    ) : (
                      <p className="text-[11px] text-[var(--text-muted)]">
                        No company logo uploaded yet. Use Edit Builder to upload a square brand logo.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {builderDrawerTab === 'credentials' && (
                <div className="space-y-4 text-xs">
                  <div className="p-3.5 rounded-2xl bg-[var(--bg-muted)]/30 border border-[var(--border)] space-y-2.5">
                    <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block">Authorized Applicant</span>
                    <div className="flex items-center justify-between">
                      <strong className="text-sm text-[var(--text-primary)]">{selectedBuilder.applicantName}</strong>
                      <span className="text-[10px] text-[var(--text-muted)]">Primary Director</span>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
                      <span className="text-[var(--text-muted)] flex items-center gap-1.5">
                        <Mail size={12} /> {selectedBuilder.email}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(selectedBuilder.email, 'Email')}
                        className="p-1 text-[var(--text-muted)] hover:text-brand"
                      >
                        <Copy size={12} />
                      </button>
                    </div>

                    {selectedBuilder.phone !== 'N/A' && (
                      <div className="flex items-center justify-between pt-2 border-t border-[var(--border)]">
                        <span className="text-[var(--text-muted)] flex items-center gap-1.5">
                          <Phone size={12} /> {selectedBuilder.phone}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(selectedBuilder.phone, 'Phone')}
                          className="p-1 text-[var(--text-muted)] hover:text-brand"
                        >
                          <Copy size={12} />
                        </button>
                      </div>
                    )}
                  </div>

                  {selectedBuilder.internalNotes && (
                    <div className="p-3.5 rounded-2xl bg-[var(--bg-muted)]/30 border border-[var(--border)]">
                      <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block">Internal Audit Note</span>
                      <p className="text-xs text-[var(--text-secondary)] italic mt-1 leading-relaxed">
                        {selectedBuilder.internalNotes}
                      </p>
                    </div>
                  )}

                  {selectedBuilder.adminNote && (
                    <div className="p-3.5 rounded-2xl bg-amber-500/5 border border-amber-500/20">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">User Note for Admin</span>
                        <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/20">Admin Only</span>
                      </div>
                      <p className="text-xs text-[var(--text-primary)] leading-relaxed whitespace-pre-line">
                        {selectedBuilder.adminNote}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Drawer Bottom Actions */}
            <div className="p-3 sm:p-4 border-t border-[var(--border)] bg-[var(--bg-muted)]/20 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setDeleteConfirm({ item: selectedBuilder, type: 'builder' })}
                className="h-8 px-3 rounded-full text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500 hover:text-white border border-rose-500/25 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
              >
                <Trash2 size={13} /> Deactivate
              </button>

              <div className="flex items-center flex-wrap gap-1.5 sm:gap-2">
                {selectedBuilder.status === 'Pending' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setRejectPrompt({ item: selectedBuilder, type: 'builder' })}
                      disabled={isSubmittingAction}
                      className="h-8 px-3 rounded-full text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 border border-rose-500/25 transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
                    >
                      <Ban size={13} /> Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => updateBuilderStatus(selectedBuilder, 'Approved')}
                      disabled={isSubmittingAction}
                      className="h-8 px-3.5 rounded-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs cursor-pointer flex items-center gap-1.5 transition-all disabled:opacity-50 whitespace-nowrap"
                    >
                      <Check size={13} strokeWidth={2.5} /> Approve
                    </button>
                  </>
                ) : selectedBuilder.status === 'Approved' ? (
                  <div className="flex items-center flex-wrap gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      onClick={(e) => handleToggleDeveloperLive(selectedBuilder, e)}
                      disabled={togglingLiveId === selectedBuilder._id}
                      className={`h-8 px-3 rounded-full text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition-all border shadow-2xs whitespace-nowrap ${
                        selectedBuilder.isLive
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500 hover:text-white'
                          : 'bg-zinc-500/15 text-zinc-700 dark:text-zinc-300 border-zinc-500/30 hover:bg-brand hover:text-white hover:border-brand'
                      }`}
                      title={selectedBuilder.isLive ? 'Click to hide developer from mobile app screen' : 'Click to give permission and make live on mobile app screen'}
                    >
                      <span className={`w-2 h-2 rounded-full shrink-0 ${selectedBuilder.isLive ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-400'}`} />
                      <span>{togglingLiveId === selectedBuilder._id ? 'Updating...' : selectedBuilder.isLive ? 'Screen: ON' : 'Screen: OFF'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRejectPrompt({ item: selectedBuilder, type: 'builder' })}
                      disabled={isSubmittingAction}
                      className="h-8 px-3 rounded-full text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 border border-rose-500/25 transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
                    >
                      <Ban size={13} /> Suspend
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => updateBuilderStatus(selectedBuilder, 'Approved')}
                    disabled={isSubmittingAction}
                    className="h-8 px-4 rounded-full text-xs font-semibold bg-brand hover:bg-brand-dark text-white shadow-xs cursor-pointer flex items-center gap-1.5 transition-all disabled:opacity-50 whitespace-nowrap"
                  >
                    <CheckCircle2 size={13} /> Re-verify Builder
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>), document.body)
      )}

      {/* ── 09. PROJECT REVIEW & MODERATION DRAWER (Slide-Over Panel) ── */}
      {selectedProject && (
        createPortal((<div className="listing-viewport-overlay fixed inset-0 bg-black/60 backdrop-blur-xs z-[60] flex items-center justify-end">
          <div className="bg-[var(--bg-surface)] text-[var(--text-primary)] h-dvh max-w-xl sm:max-w-2xl w-full min-w-0 shadow-2xl sm:border-l border-[var(--border)] flex flex-col justify-between animate-slide-left">
            {/* Drawer Top Header (Mobile-Responsive) */}
            <div className="p-3.5 sm:p-5 border-b border-[var(--border)] flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 sm:gap-3 shrink-0">
              <div className="flex items-start justify-between gap-2 min-w-0 w-full sm:flex-1">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center flex-wrap gap-1.5 sm:gap-2">
                    <span className="font-mono text-xs font-bold text-brand">{selectedProject.id}</span>
                    {getProjectStatusBadge(selectedProject.status, 'xs')}
                  </div>
                  <h2 className="text-sm sm:text-base font-bold text-[var(--text-primary)] mt-0.5 truncate" title={selectedProject.title}>
                    {selectedProject.title}
                  </h2>
                  <p className="text-[11px] text-[var(--text-muted)] flex items-center gap-1 mt-0.5 truncate">
                    <Building2 size={11} className="text-brand shrink-0" /> <span className="truncate">{selectedProject.builder}</span> • {selectedProject.location}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedProject(null)}
                  className="sm:hidden p-1.5 rounded-xl bg-[var(--bg-muted)] hover:bg-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all cursor-pointer shrink-0"
                  title="Close Drawer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditInventoryModal(selectedProject)}
                  className="px-2.5 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-600 text-amber-700 dark:text-amber-400 hover:text-white border border-amber-500/25 text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap"
                  title="Edit Project Details"
                >
                  <Pencil size={13} />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedProject(null)}
                  className="hidden sm:flex p-1.5 rounded-xl bg-[var(--bg-muted)] hover:bg-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-all cursor-pointer"
                  title="Close Drawer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Drawer Tabs */}
            <div className="flex items-center gap-3 sm:gap-5 px-3.5 sm:px-5 border-b border-[var(--border)] text-xs font-semibold select-none bg-[var(--bg-muted)]/15 overflow-x-auto no-scrollbar shrink-0">
              {[
                { key: 'overview', label: 'Overview', icon: Building2 },
                {
                  key: 'gallery',
                  label: 'Media Gallery',
                  count: selectedProject.gallery?.length || 0,
                  icon: Film
                },
                { key: 'investment', label: 'Score & ROI', icon: Sparkles }
              ].map((tab) => {
                const IconComponent = tab.icon;
                const isActive = projectDrawerTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setProjectDrawerTab(tab.key)}
                    className={`py-2.5 sm:py-3 px-1 border-b-2 transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 ${
                      isActive
                        ? 'border-brand text-brand font-bold bg-brand/[0.04]'
                        : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border)]'
                    }`}
                  >
                    <IconComponent size={14} className={isActive ? 'text-brand shrink-0' : 'text-[var(--text-muted)] shrink-0'} />
                    <span className="truncate">{tab.label}</span>
                    {typeof tab.count === 'number' && (
                      <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold shrink-0 ${
                        isActive ? 'bg-brand/15 text-brand' : 'bg-[var(--bg-muted)] text-[var(--text-muted)]'
                      }`}>
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Drawer Scrollable Content */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 space-y-4">
              {projectDrawerTab === 'overview' && (
                <div className="space-y-4">
                  {/* Key Metrics */}
                  <div className="grid grid-cols-3 gap-2.5 text-xs">
                    <div className="p-3 rounded-2xl bg-[var(--bg-muted)]/35 border border-[var(--border)] flex flex-col justify-between min-h-[76px] transition-all hover:border-brand/40">
                      <div className="flex items-center justify-between text-[var(--text-muted)]">
                        <span className="text-[9.5px] font-bold uppercase tracking-wider">Total Units</span>
                        <Building size={13} className="text-brand/70" />
                      </div>
                      <div className="mt-2">
                        <strong className="text-xs sm:text-sm font-bold text-[var(--text-primary)] block truncate">
                          {selectedProject.units}
                        </strong>
                      </div>
                    </div>
                    <div className="p-3 rounded-2xl bg-[var(--bg-muted)]/35 border border-[var(--border)] flex flex-col justify-between min-h-[76px] transition-all hover:border-brand/40">
                      <div className="flex items-center justify-between text-[var(--text-muted)]">
                        <span className="text-[9.5px] font-bold uppercase tracking-wider">Stage</span>
                        <Layers size={13} className="text-brand/70" />
                      </div>
                      <div className="mt-2">
                        <strong className="text-xs sm:text-sm font-bold text-[var(--text-primary)] block truncate">
                          {selectedProject.stage}
                        </strong>
                      </div>
                    </div>
                    <div className="p-3 rounded-2xl bg-[var(--bg-muted)]/35 border border-[var(--border)] flex flex-col justify-between min-h-[76px] transition-all hover:border-brand/40">
                      <div className="flex items-center justify-between text-[var(--text-muted)]">
                        <span className="text-[9.5px] font-bold uppercase tracking-wider">Possession</span>
                        <Clock size={13} className="text-brand/70" />
                      </div>
                      <div className="mt-2">
                        <strong className="text-xs sm:text-sm font-bold text-[var(--text-primary)] block truncate">
                          {selectedProject.possessionDate}
                        </strong>
                      </div>
                    </div>
                  </div>

                  {/* Location & RERA */}
                  <div className="p-3.5 rounded-2xl bg-[var(--bg-muted)]/30 border border-[var(--border)] text-xs space-y-2">
                    <div className="flex items-start gap-2">
                      <MapPin size={14} className="text-brand shrink-0 mt-0.5" />
                      <div>
                        <strong className="text-[var(--text-primary)] block">{selectedProject.location}</strong>
                        <span className="text-[10px] text-[var(--text-muted)] font-mono">City: {selectedProject.city}</span>
                      </div>
                    </div>
                    <div className="pt-2 border-t border-[var(--border)]">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[10px] uppercase font-bold text-[var(--text-muted)]">RERA Registrations</span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                          {selectedProject.reraNumbers?.length || 1} RERA ID{(selectedProject.reraNumbers?.length || 1) > 1 ? 's' : ''}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(selectedProject.reraNumbers?.length > 0 ? selectedProject.reraNumbers : [{ name: 'Phase 1', reraNumber: selectedProject.reraNumber }]).map((rItem, idx) => {
                          const reraVal = typeof rItem === 'string' ? rItem : (rItem?.reraNumber || '');
                          const nameVal = typeof rItem === 'string' ? `Phase ${idx + 1}` : (rItem?.name || '');
                          return (
                            <div key={idx} className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-[var(--bg-surface)] border border-[var(--border)] text-xs font-bold text-[var(--text-primary)]">
                              {nameVal && (
                                <span className="font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 px-1 py-0.5 rounded text-[10px]">
                                  {nameVal}
                                </span>
                              )}
                              <span className="font-mono">{reraVal}</span>
                              <button
                                type="button"
                                onClick={() => copyToClipboard(reraVal, nameVal || `RERA #${idx + 1}`)}
                                className="text-[var(--text-muted)] hover:text-brand transition-colors cursor-pointer"
                                title="Copy RERA"
                              >
                                <Copy size={10} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Description */}
                  {selectedProject.description && (
                    <div className="p-3.5 rounded-2xl bg-[var(--bg-muted)]/30 border border-[var(--border)] text-xs space-y-1">
                      <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block">Project Description</span>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                        {selectedProject.description}
                      </p>
                    </div>
                  )}

                  {/* Audit Checklist */}
                  <div className="p-3.5 rounded-2xl bg-[var(--bg-muted)]/30 border border-[var(--border)] text-xs space-y-2">
                    <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block">Moderation Checklist</span>
                    <div className="space-y-1.5 text-[11px] text-[var(--text-secondary)]">
                      <p className="flex items-center gap-2">
                        <Check size={13} className="text-emerald-500" /> RERA registration number validated
                      </p>
                      <p className="flex items-center gap-2">
                        <Check size={13} className="text-emerald-500" /> Blueprint and master structural layout checked
                      </p>
                      <p className="flex items-center gap-2">
                        <Check size={13} className="text-emerald-500" /> High-definition photo and video tours inspected
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {projectDrawerTab === 'gallery' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[var(--text-primary)]">
                      Media Gallery ({selectedProject.gallery?.length || 0})
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)]">Click on item to preview</span>
                  </div>

                  {selectedProject.gallery?.length === 0 ? (
                    <div className="p-8 text-center bg-[var(--bg-muted)]/30 rounded-xl text-xs text-[var(--text-muted)]">
                      No media files uploaded for this project yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {selectedProject.gallery.map((media, idx) => (
                        <div
                          key={idx}
                          onClick={() => setLightboxDoc({
                            url: media.url,
                            title: `${selectedProject.title} - ${media.type === 'video' ? 'Video Tour' : 'Photo'}`,
                            type: media.type
                          })}
                          className="relative aspect-video rounded-xl overflow-hidden border border-[var(--border)] bg-black/10 hover:border-brand cursor-pointer group shadow-2xs"
                        >
                          {media.type === 'video' ? (
                            <div className="w-full h-full bg-slate-900 flex items-center justify-center">
                              <video src={media.url} className="w-full h-full object-cover opacity-70" preload="metadata" muted />
                              <div className="absolute inset-0 flex items-center justify-center bg-black/30 group-hover:bg-black/10">
                                <div className="w-7 h-7 rounded-full bg-purple-600 text-white flex items-center justify-center shadow-xs">
                                  <Play size={11} className="fill-white ml-0.5" />
                                </div>
                              </div>
                              <span className="absolute bottom-1 left-1 bg-purple-600 text-white text-[8px] font-bold px-1.5 py-0.2 rounded">
                                VIDEO
                              </span>
                            </div>
                          ) : (
                            <img src={media.url} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {projectDrawerTab === 'investment' && (
                <div className="space-y-4">
                  {/* Score Ribbon */}
                  <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">
                        GharMB Investment Rating
                      </span>
                      <div className="flex items-baseline gap-2 mt-0.5">
                        <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                          {selectedProject.investmentScore?.overall || selectedProject.score || 0}
                        </span>
                        <span className="text-xs text-[var(--text-muted)] font-bold">/ 10</span>
                      </div>
                    </div>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                      {selectedProject.investmentScore?.grade || 'Good'}
                    </span>
                  </div>

                  {/* Metric Breakdown */}
                  <div className="p-3.5 rounded-2xl bg-[var(--bg-muted)]/30 border border-[var(--border)] text-xs space-y-2">
                    <span className="text-[10px] font-bold uppercase text-[var(--text-muted)] block">Parameter Breakdown</span>
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div className="flex justify-between">
                        <span className="text-[var(--text-muted)]">Connectivity:</span>
                        <strong className="text-[var(--text-primary)]">{selectedProject.investmentScore?.metrics?.connectivity ?? 0} / 10</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--text-muted)]">Rental Potential:</span>
                        <strong className="text-[var(--text-primary)]">{selectedProject.investmentScore?.metrics?.rentalPotential ?? 0} / 10</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--text-muted)]">Growth Potential:</span>
                        <strong className="text-[var(--text-primary)]">{selectedProject.investmentScore?.metrics?.growthPotential ?? 0} / 10</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--text-muted)]">Family Living:</span>
                        <strong className="text-[var(--text-primary)]">{selectedProject.investmentScore?.metrics?.familyLiving ?? 0} / 10</strong>
                      </div>
                      <div className="flex justify-between col-span-2">
                        <span className="text-[var(--text-muted)]">Future Demand:</span>
                        <strong className="text-[var(--text-primary)]">{selectedProject.investmentScore?.metrics?.futureDemand ?? 0} / 10</strong>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openScoreModal(selectedProject)}
                      className="w-full mt-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
                    >
                      <Sparkles size={12} /> Edit Investment Score Parameters
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Drawer Bottom Actions */}
            <div className="p-3 sm:p-4 border-t border-[var(--border)] bg-[var(--bg-muted)]/20 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setDeleteConfirm({ item: selectedProject, type: 'project' })}
                className="h-8 px-3 rounded-full text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 hover:bg-rose-500 hover:text-white border border-rose-500/25 transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
              >
                <Trash2 size={13} /> Delete
              </button>

              <div className="flex items-center flex-wrap gap-1.5 sm:gap-2">
                {selectedProject.status === 'Published' && !selectedProject.isSold && (
                  <button
                    type="button"
                    onClick={() => toggleProjectSoldStatus(selectedProject, true)}
                    disabled={isSubmittingAction}
                    className="h-8 px-3.5 rounded-full text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white shadow-xs cursor-pointer flex items-center gap-1.5 transition-all disabled:opacity-50"
                    title="Mark this project as Sold Out"
                  >
                    <Tag size={13} strokeWidth={2.2} /> Mark as Sold Out
                  </button>
                )}

                {(selectedProject.status === 'Sold' || selectedProject.isSold) && (
                  <button
                    type="button"
                    onClick={() => toggleProjectSoldStatus(selectedProject, false)}
                    disabled={isSubmittingAction}
                    className="h-8 px-3.5 rounded-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs cursor-pointer flex items-center gap-1.5 transition-all disabled:opacity-50"
                    title="Relist this project as Available"
                  >
                    <RotateCcw size={13} /> Relist as Available
                  </button>
                )}

                {selectedProject.status !== 'Published' && selectedProject.status !== 'Sold' && (
                  <button
                    type="button"
                    onClick={() => updateProjectStatus(selectedProject, 'Published')}
                    disabled={isSubmittingAction}
                    className="h-8 px-4 rounded-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs cursor-pointer flex items-center gap-1.5 transition-all disabled:opacity-50"
                  >
                    <Check size={13} strokeWidth={2.5} /> Publish Project Live
                  </button>
                )}

                {selectedProject.status === 'Published' && !selectedProject.isSold && (
                  <button
                    type="button"
                    onClick={() => setRejectPrompt({ item: selectedProject, type: 'project' })}
                    disabled={isSubmittingAction}
                    className="h-8 px-3.5 rounded-full text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 border border-rose-500/25 transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Ban size={13} /> Suspend / Archive
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>), document.body)
      )}

      {/* ── 10. REJECTION / SUSPENSION MODAL ── */}
      {rejectPrompt && (
        createPortal((<div className="listing-viewport-overlay fixed inset-0 bg-black/60 backdrop-blur-xs z-[70] flex items-center justify-center p-3 sm:p-4">
          <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl max-w-md w-full p-4 sm:p-5 shadow-2xl space-y-4 animate-scale-up max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain custom-scrollbar">
            <div className="flex items-center gap-2.5 text-rose-500">
              <div className="w-8 h-8 rounded-xl bg-rose-500/10 flex items-center justify-center">
                <Ban size={18} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[var(--text-primary)]">
                  {rejectPrompt.type === 'builder'
                    ? rejectPrompt.item.status === 'Pending' ? 'Decline Builder Application' : 'Suspend Builder License'
                    : 'Suspend Project Listing'}
                </h4>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {rejectPrompt.item.companyName || rejectPrompt.item.title}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase block">
                Select Standard Reason
              </label>
              <div className="space-y-1 max-h-36 overflow-y-auto">
                {PRESET_REJECT_REASONS.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => { setSelectedRejectReason(preset); setCustomRejectNote(preset); }}
                    className={`w-full text-left p-2 rounded-xl text-[11px] font-medium transition-all border ${
                      selectedRejectReason === preset
                        ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30 font-bold'
                        : 'bg-[var(--bg-muted)] text-[var(--text-subtle)] border-transparent hover:border-[var(--border)]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <label className="text-[10px] font-bold text-[var(--text-muted)] uppercase block">
                Official Feedback Sent to Applicant
              </label>
              <textarea
                rows={3}
                value={customRejectNote || selectedRejectReason}
                onChange={(e) => setCustomRejectNote(e.target.value)}
                placeholder="Enter audit/rejection feedback explaining what needs to be corrected..."
                className="w-full p-2.5 border border-[var(--border)] bg-[var(--bg-muted)] rounded-xl text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand"
              />
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setRejectPrompt(null)}
                className="flex-1 py-2 border border-[var(--border)] rounded-xl text-xs font-bold text-[var(--text-subtle)] hover:bg-[var(--bg-muted)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const finalReason = customRejectNote || selectedRejectReason;
                  if (rejectPrompt.type === 'builder') {
                    updateBuilderStatus(rejectPrompt.item, 'Rejected', finalReason);
                  } else {
                    updateProjectStatus(rejectPrompt.item, 'Archived', finalReason);
                  }
                }}
                className="flex-1 py-2 bg-rose-500 hover:bg-rose-600 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>), document.body)
      )}

      {/* ── 11. DELETION CONFIRMATION MODAL ── */}
      {deleteConfirm && (
        createPortal((<div className="listing-viewport-overlay fixed inset-0 bg-black/60 backdrop-blur-xs z-[70] flex items-center justify-center p-4">
          <div className="bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl max-w-sm w-full p-5 shadow-2xl space-y-4 text-center max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain">
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto">
              <Trash2 size={20} />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-[var(--text-primary)]">
                {deleteConfirm.type === 'project' ? 'Permanently Delete Project?' : 'Permanently Deactivate Builder?'}
              </h4>
              <p className="text-xs text-[var(--text-muted)]">
                {deleteConfirm.type === 'project' ? 'Are you sure you want to permanently delete ' : 'Are you sure you want to deactivate '}
                <strong className="text-[var(--text-primary)]">
                  {deleteConfirm.item.name || deleteConfirm.item.companyName || deleteConfirm.item.title}
                </strong>
                {deleteConfirm.type === 'project'
                  ? '? This project and its associated enquiries will be removed from GharMB.'
                  : '? This action removes their access from GharMB.'}
              </p>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                disabled={isSubmittingAction}
                onClick={() => setDeleteConfirm(null)}
                className="flex-1 py-2 border border-[var(--border)] rounded-xl text-xs font-bold text-[var(--text-subtle)] hover:bg-[var(--bg-muted)] cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSubmittingAction}
                onClick={() => {
                  if (deleteConfirm.type === 'builder') {
                    deleteBuilder(deleteConfirm.item);
                  } else {
                    deleteProject(deleteConfirm.item);
                  }
                }}
                className="flex-1 py-2 bg-rose-500 hover:bg-rose-600 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSubmittingAction
                  ? (deleteConfirm.type === 'project' ? 'Deleting Project...' : 'Deactivating Builder...')
                  : (deleteConfirm.type === 'project' ? 'Delete Project' : 'Deactivate Builder')}
              </button>
            </div>
          </div>
        </div>), document.body)
      )}

      {/* ── 12. INVESTMENT SCORE METRICS MODAL ── */}
      {editingScoreProject && (
        createPortal((<div className="listing-viewport-overlay fixed inset-0 bg-black/60 backdrop-blur-xs z-[70] flex items-center justify-center p-3 sm:p-4">
          <div className="bg-[var(--bg-surface)] text-[var(--text-primary)] max-w-lg w-full rounded-2xl shadow-2xl border border-[var(--border)] p-4 sm:p-6 space-y-4 sm:space-y-5 animate-scale-up max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain custom-scrollbar">
            <div className="flex justify-between items-start border-b border-[var(--border)] pb-3.5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                  <Sparkles size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-black text-[var(--text-primary)]">
                    Edit Investment Score
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {editingScoreProject.title} ({editingScoreProject.id})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingScoreProject(null)}
                className="p-1.5 bg-[var(--bg-muted)] hover:bg-[var(--bg-muted)]/80 text-[var(--text-muted)] rounded-lg cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>

            {/* Calculated Overall Preview */}
            <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/25 rounded-xl flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">
                  Calculated Overall Score
                </span>
                <div className="flex items-baseline gap-2 mt-0.5">
                  <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                    {computedOverall}
                  </span>
                  <span className="text-xs text-[var(--text-muted)] font-bold">/ 10</span>
                </div>
              </div>
              <span className="text-xs font-black px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                {computedGrade}
              </span>
            </div>

            {/* 5 Parameters Sliders */}
            <div className="space-y-3 text-xs">
              {[
                { key: 'connectivity', label: 'Connectivity', desc: 'Metro, highway, railway proximity' },
                { key: 'rentalPotential', label: 'Rental Potential', desc: 'Expected rental yield & tenant demand' },
                { key: 'growthPotential', label: 'Growth Potential', desc: '5-year capital appreciation projection' },
                { key: 'familyLiving', label: 'Family Living', desc: 'Schools, parks, hospitals & safety' },
                { key: 'futureDemand', label: 'Future Demand', desc: 'Upcoming infra, SEZ, commercial hubs' },
              ].map(({ key, label, desc }) => (
                <div key={key} className="p-2.5 bg-[var(--bg-muted)]/60 rounded-xl space-y-1.5">
                  <div className="flex justify-between items-center">
                    <div>
                      <span className="font-bold text-[var(--text-primary)]">{label}</span>
                      <span className="text-[10px] text-[var(--text-muted)] block">{desc}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0"
                        max="10"
                        step="0.1"
                        value={scoreForm[key]}
                        onChange={(e) => {
                          const val = Math.min(10, Math.max(0, parseFloat(e.target.value) || 0));
                          setScoreForm((prev) => ({ ...prev, [key]: val }));
                        }}
                        className="w-14 px-2 py-1 bg-[var(--bg-surface)] border border-[var(--border)] rounded-lg text-center font-black text-xs text-[var(--text-primary)] focus:outline-none focus:border-emerald-500"
                      />
                      <span className="text-[10px] font-bold text-[var(--text-muted)]">/ 10</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="10"
                    step="0.1"
                    value={scoreForm[key]}
                    onChange={(e) =>
                      setScoreForm((prev) => ({ ...prev, [key]: parseFloat(e.target.value) }))
                    }
                    className="w-full accent-emerald-500 cursor-pointer h-1.5 bg-[var(--border)] rounded-lg"
                  />
                </div>
              ))}
            </div>

            {/* Modal Actions */}
            <div className="flex items-center gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => setEditingScoreProject(null)}
                className="flex-1 py-2.5 border border-[var(--border)] hover:bg-[var(--bg-muted)] text-[var(--text-subtle)] rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveScore}
                disabled={isSavingScore}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/20"
              >
                {isSavingScore ? (
                  <span>Saving...</span>
                ) : (
                  <>
                    <Check size={14} /> Save Investment Score
                  </>
                )}
              </button>
            </div>
          </div>
        </div>), document.body)
      )}

      {/* ── 13. IN-APP DOCUMENT & VIDEO LIGHTBOX PREVIEW MODAL ── */}
      {lightboxDoc && (
        createPortal((<div
          onClick={(e) => { if (e.target === e.currentTarget) setLightboxDoc(null); }}
          className="listing-viewport-overlay fixed inset-0 bg-black/85 backdrop-blur-md z-[90] flex flex-col items-center justify-between p-3 sm:p-6 animate-fade-in"
        >
          {/* Lightbox Topbar (Mobile-Responsive: title + close on row 1, controls on row 2 < sm) */}
          <div className="w-full max-w-5xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-white pb-3 border-b border-white/10 shrink-0">
            <div className="flex items-center justify-between gap-2.5 min-w-0 w-full sm:flex-1">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <FileCheck size={18} className="text-brand shrink-0" />
                <div className="min-w-0 flex-1">
                  <h4 className="text-xs sm:text-sm font-bold truncate">{lightboxDoc.title}</h4>
                  <span className="text-[10px] text-white/60 block truncate">Government Verification Document & Media</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLightboxDoc(null)}
                className="sm:hidden p-1.5 rounded-lg bg-white/20 hover:bg-rose-500 text-white transition-all cursor-pointer shrink-0"
                title="Close Lightbox"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 w-full sm:w-auto shrink-0 overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.max(0.75, z - 0.25))}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer shrink-0"
                  title="Zoom Out"
                >
                  <ZoomOut size={16} />
                </button>
                <span className="text-xs font-mono font-bold px-1.5 whitespace-nowrap">{Math.round(zoomLevel * 100)}%</span>
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.min(3, z + 0.25))}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer shrink-0"
                  title="Zoom In"
                >
                  <ZoomIn size={16} />
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer shrink-0"
                  title="Rotate 90deg"
                >
                  <RotateCw size={16} />
                </button>
                <a
                  href={lightboxDoc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-all cursor-pointer shrink-0"
                  title="Open in New Tab"
                >
                  <ExternalLink size={16} />
                </a>
                <button
                  type="button"
                  onClick={() => setLightboxDoc(null)}
                  className="hidden sm:inline-flex p-1.5 rounded-lg bg-white/20 hover:bg-rose-500 text-white transition-all cursor-pointer ml-1 shrink-0"
                  title="Close Lightbox"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
          </div>

          {/* Lightbox Center Document View */}
          <div className="flex-1 w-full max-w-5xl flex items-center justify-center overflow-auto p-4">
            <div
              className="transition-transform duration-200 ease-out origin-center max-w-full max-h-[75vh]"
              style={{
                transform: `scale(${zoomLevel}) rotate(${rotation}deg)`
              }}
            >
              {(lightboxDoc.type === 'video' || (typeof lightboxDoc.url === 'string' && /\.(mp4|webm|mov|m4v|mkv|avi|3gp)$/i.test(lightboxDoc.url.split('?')[0]))) ? (
                <video
                  src={lightboxDoc.url}
                  controls
                  autoPlay
                  playsInline
                  className="max-h-[75vh] w-auto max-w-full rounded-lg shadow-2xl object-contain border border-white/20 bg-black"
                />
              ) : (
                <img
                  src={lightboxDoc.url}
                  alt={lightboxDoc.title}
                  className="max-h-[75vh] w-auto max-w-full rounded-lg shadow-2xl object-contain border border-white/20 bg-white"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                    if (e.currentTarget.nextSibling) {
                      e.currentTarget.nextSibling.style.display = 'flex';
                    }
                  }}
                />
              )}
              <div className="hidden flex-col items-center justify-center p-8 bg-zinc-900 border border-white/20 rounded-2xl text-center space-y-3">
                <FileText size={48} className="text-brand" />
                <p className="text-white text-sm font-semibold">PDF or External Document</p>
                <a
                  href={lightboxDoc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-brand text-white rounded-xl text-xs font-bold flex items-center gap-1.5"
                >
                  <ExternalLink size={14} /> Open in Dedicated Document Viewer
                </a>
              </div>
            </div>
          </div>

          {/* Lightbox Footer */}
          <div className="w-full max-w-5xl text-center sm:text-left text-[10px] sm:text-[11px] text-white/50 pt-2 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-1 shrink-0">
            <span>Use Zoom & Rotate to audit license numbers, registration dates, and statutory seals</span>
            <span className="font-mono truncate max-w-full sm:max-w-xs">{lightboxDoc.title}</span>
          </div>
        </div>), document.body)
      )}

      {/* ── 14. ADD BUILDER 3-STEP WIZARD MODAL (MOBILE APP PARITY) ── */}
      {isAddBuilderOpen && (
        createPortal((<div
          onClick={(e) => { if (e.target === e.currentTarget) closeAddBuilderModal(); }}
          className="listing-viewport-overlay fixed inset-0 z-[70] bg-black/55 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
        >
          <div className="w-full min-w-0 max-h-[100dvh] max-sm:h-dvh sm:max-h-[92dvh] sm:max-w-xl bg-[var(--bg-surface)] sm:border border-[var(--border)] sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col">
            {/* Modal Header + 3-Step Indicator */}
            <div className="p-4 sm:p-5 border-b border-[var(--border)] bg-[var(--bg-muted)]/30 space-y-3 shrink-0">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-brand/15 text-brand flex items-center justify-center shrink-0">
                    <Building2 size={18} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-[var(--text-primary)] truncate">
                      {editingBuilderId ? 'Edit Builder / Developer Partner' : 'Add Builder / Developer Partner'}
                    </h3>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">
                      Step {addBuilderStep} of 3 •{' '}
                      {addBuilderStep === 1
                        ? 'Company & Basic Details'
                        : addBuilderStep === 2
                          ? 'Mandatory Verification Documents'
                          : 'Business Profile & Live Status'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeAddBuilderModal}
                  disabled={isCreatingBuilder}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                  aria-label="Close modal"
                >
                  <X size={16} />
                </button>
              </div>

              {/* 3-Step Progress Stepper */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {[
                  { step: 1, label: '1. Company Info' },
                  { step: 2, label: '2. Documents' },
                  { step: 3, label: '3. Profile & Live' },
                ].map((s) => {
                  const isCurrent = addBuilderStep === s.step;
                  const isDone = addBuilderStep > s.step;
                  return (
                    <button
                      key={s.step}
                      type="button"
                      onClick={() => {
                        if (s.step < addBuilderStep) setAddBuilderStep(s.step);
                      }}
                      className={`py-1.5 px-2.5 rounded-lg text-[10.5px] font-bold border transition-all text-center whitespace-nowrap shrink-0 flex-1 ${
                        isCurrent
                          ? 'bg-brand text-white border-brand shadow-2xs'
                          : isDone
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 cursor-pointer'
                            : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border)] cursor-default'
                      }`}
                    >
                      {isDone ? `✓ ${s.label}` : s.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleCreateBuilderSubmit} className="flex flex-col flex-1 min-h-0">
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4 custom-scrollbar text-xs">
                {/* STEP 1: COMPANY & BASIC DETAILS */}
                {addBuilderStep === 1 && (
                  <div className="space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[var(--text-primary)] block">
                          Contact / Applicant Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={addBuilderForm.name}
                          onChange={(e) => setAddBuilderForm({ ...addBuilderForm, name: e.target.value })}
                          placeholder="e.g. Rajesh Singhania"
                          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] focus:border-brand focus:bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] outline-none transition-all"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[var(--text-primary)] block">
                          Mobile Number <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="tel"
                          value={addBuilderForm.phone}
                          onChange={(e) => setAddBuilderForm({ ...addBuilderForm, phone: e.target.value })}
                          placeholder="+91 98XXXXXXXX"
                          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] focus:border-brand focus:bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] outline-none transition-all font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[var(--text-primary)] block">
                          Company / Developer Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={addBuilderForm.companyName}
                          onChange={(e) => setAddBuilderForm({ ...addBuilderForm, companyName: e.target.value })}
                          placeholder="e.g. Singhania Lifespaces & Infra"
                          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] focus:border-brand focus:bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] outline-none transition-all"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[var(--text-primary)] block">
                          Email Address <span className="text-[var(--text-muted)] font-normal">(Optional)</span>
                        </label>
                        <input
                          type="email"
                          value={addBuilderForm.email}
                          onChange={(e) => setAddBuilderForm({ ...addBuilderForm, email: e.target.value })}
                          placeholder="builder@company.com"
                          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] focus:border-brand focus:bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] outline-none transition-all"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[var(--text-primary)] block">
                          RERA Registration No. <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={addBuilderForm.reraNumber}
                          onChange={(e) => setAddBuilderForm({ ...addBuilderForm, reraNumber: e.target.value })}
                          placeholder="e.g. MAHRERA/P51800049281"
                          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] focus:border-brand focus:bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] outline-none transition-all font-mono"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[var(--text-primary)] block">
                          GST Number <span className="text-[var(--text-muted)] font-normal">(Optional)</span>
                        </label>
                        <input
                          type="text"
                          value={addBuilderForm.gstNumber}
                          onChange={(e) => setAddBuilderForm({ ...addBuilderForm, gstNumber: e.target.value.toUpperCase() })}
                          placeholder="e.g. 27AAACS1234F1Z5"
                          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] focus:border-brand focus:bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] outline-none transition-all font-mono uppercase"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[var(--text-primary)] block">
                          City of Operation <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={addBuilderForm.cityOfOperation}
                          onChange={(e) => setAddBuilderForm({ ...addBuilderForm, cityOfOperation: e.target.value })}
                          placeholder="e.g. Mumbai, Gurugram, Noida"
                          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] focus:border-brand focus:bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] outline-none transition-all"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[var(--text-primary)] block">
                          Years in Business
                        </label>
                        <select
                          value={addBuilderForm.yearsInBusiness}
                          onChange={(e) => setAddBuilderForm({ ...addBuilderForm, yearsInBusiness: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] focus:border-brand focus:bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] outline-none cursor-pointer"
                        >
                          {YEARS_IN_BUSINESS_OPTIONS.map((yr) => (
                            <option key={yr} value={yr}>{yr}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 2: MANDATORY VERIFICATION DOCUMENTS */}
                {addBuilderStep === 2 && (
                  <div className="space-y-3">
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-800 dark:text-amber-300 flex items-start gap-2">
                      <ShieldAlert size={14} className="shrink-0 mt-0.5 text-amber-600" />
                      <span>
                        Same as the mobile app flow, <strong>RERA Certificate</strong> and <strong>Company PAN Card</strong> are mandatory. Accepted formats: JPG, PNG, WEBP, or PDF.
                      </span>
                    </div>

                    {[
                      {
                        key: 'reraCertificate',
                        title: 'RERA Registration Certificate',
                        subtitle: 'Valid state RERA license / builder registration certificate',
                        required: true,
                        accept: 'image/*,.pdf',
                      },
                      {
                        key: 'panCard',
                        title: 'Company / Developer PAN Card',
                        subtitle: 'Clear scan of corporate or proprietor PAN document',
                        required: true,
                        accept: 'image/*,.pdf',
                      },
                      {
                        key: 'companyLogo',
                        title: 'Company Logo / Brand Mark',
                        subtitle: 'Optional square logo shown on developer profile & projects',
                        required: false,
                        accept: 'image/*',
                      },
                    ].map((docCfg) => {
                      const fileObj = addBuilderForm[`${docCfg.key}File`];
                      const previewVal = addBuilderForm[`${docCfg.key}Preview`];
                      const hasExistingUrl = !fileObj && Boolean(previewVal);
                      const isPdfUrl = hasExistingUrl && /\.pdf(\?|$)/i.test(previewVal);
                      const isImageFile = fileObj ? fileObj.type?.startsWith('image/') : (hasExistingUrl && !isPdfUrl);

                      return (
                        <div
                          key={docCfg.key}
                          className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg-muted)]/30 space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                                {docCfg.title}
                                {docCfg.required ? (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400">
                                    Required
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[var(--bg-muted)] text-[var(--text-muted)]">
                                    Optional
                                  </span>
                                )}
                              </span>
                              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{docCfg.subtitle}</p>
                            </div>
                          </div>

                          {(fileObj || hasExistingUrl) ? (
                            <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[var(--bg-surface)] border border-emerald-500/35">
                              <div className="flex items-center gap-2.5 min-w-0">
                                {isImageFile && previewVal ? (
                                  <img
                                    src={previewVal}
                                    alt={docCfg.title}
                                    className="w-11 h-11 rounded-lg object-cover border border-[var(--border)] shrink-0"
                                  />
                                ) : (
                                  <div className="w-11 h-11 rounded-lg bg-brand/10 text-brand flex items-center justify-center shrink-0">
                                    <FileText size={18} />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                                    {fileObj ? fileObj.name : `${docCfg.title} (On File)`}
                                  </p>
                                  <p className="text-[10.5px] text-emerald-600 dark:text-emerald-400 font-medium">
                                    {fileObj
                                      ? `${(fileObj.size / 1024).toFixed(1)} KB • Ready to upload`
                                      : 'Uploaded document • Keep or Replace'}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <label className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[var(--bg-muted)] hover:bg-brand hover:text-white text-[var(--text-primary)] transition-colors cursor-pointer">
                                  Replace
                                  <input
                                    type="file"
                                    accept={docCfg.accept}
                                    className="hidden"
                                    onChange={(e) => {
                                      const selected = e.target.files?.[0];
                                      if (selected) handleBuilderDocSelect(docCfg.key, selected);
                                      e.target.value = '';
                                    }}
                                  />
                                </label>
                                <button
                                  type="button"
                                  onClick={() => clearBuilderDoc(docCfg.key)}
                                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                >
                                  Remove
                                </button>
                              </div>
                            </div>
                          ) : (
                            <label className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-dashed border-[var(--border)] hover:border-brand bg-[var(--bg-surface)] hover:bg-brand/[0.03] text-xs font-semibold text-[var(--text-muted)] hover:text-brand transition-all cursor-pointer">
                              <Upload size={14} />
                              <span>Choose {docCfg.title}</span>
                              <input
                                type="file"
                                accept={docCfg.accept}
                                className="hidden"
                                onChange={(e) => {
                                  const selected = e.target.files?.[0];
                                  if (selected) handleBuilderDocSelect(docCfg.key, selected);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* STEP 3: BUSINESS PROFILE & LIVE STATUS */}
                {addBuilderStep === 3 && (
                  <div className="space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[var(--text-primary)] block">
                          Units Delivered
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={addBuilderForm.unitsDelivered}
                          onChange={(e) => setAddBuilderForm({ ...addBuilderForm, unitsDelivered: e.target.value })}
                          placeholder="e.g. 480"
                          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] focus:border-brand focus:bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] outline-none transition-all"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[var(--text-primary)] block">
                          ISO 9001 Certification
                        </label>
                        <button
                          type="button"
                          onClick={() => setAddBuilderForm({ ...addBuilderForm, isIsoCertified: !addBuilderForm.isIsoCertified })}
                          className={`w-full px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between transition-all cursor-pointer ${
                            addBuilderForm.isIsoCertified
                              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-400'
                              : 'bg-[var(--bg-muted)]/60 border-[var(--border)] text-[var(--text-muted)]'
                          }`}
                        >
                          <span>{addBuilderForm.isIsoCertified ? 'ISO Certified Entity' : 'Not ISO Certified'}</span>
                          <span className={`w-4 h-4 rounded-full flex items-center justify-center ${
                            addBuilderForm.isIsoCertified ? 'bg-emerald-500 text-white' : 'bg-[var(--border)]'
                          }`}>
                            {addBuilderForm.isIsoCertified && <Check size={11} strokeWidth={3} />}
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-semibold text-[var(--text-primary)]">
                          Company Bio & Track Record
                        </label>
                        <span className="text-[10px] text-[var(--text-muted)]">
                          {addBuilderForm.bio.length}/1000
                        </span>
                      </div>
                      <textarea
                        rows={3}
                        maxLength={1000}
                        value={addBuilderForm.bio}
                        onChange={(e) => setAddBuilderForm({ ...addBuilderForm, bio: e.target.value })}
                        placeholder="Brief company overview, flagship developments, and key locations..."
                        className="w-full p-3 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] focus:border-brand focus:bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] outline-none transition-all resize-none"
                      />
                    </div>

                    {/* Default Approved & Live Selector */}
                    <div className="p-3.5 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.05] space-y-2">
                      <label className="text-[11px] font-bold text-[var(--text-primary)] block">
                        Verification & Live Publishing Status
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {[
                          {
                            val: 'approved',
                            title: 'Approved & Live (Default)',
                            desc: 'Immediately verified and visible on live platform',
                          },
                          {
                            val: 'pending',
                            title: 'Save as Pending Audit',
                            desc: 'Keep in review queue before going live',
                          },
                        ].map((opt) => {
                          const selected = addBuilderForm.builderVerificationStatus === opt.val;
                          return (
                            <button
                              key={opt.val}
                              type="button"
                              onClick={() => setAddBuilderForm({ ...addBuilderForm, builderVerificationStatus: opt.val })}
                              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                                selected
                                  ? opt.val === 'approved'
                                    ? 'bg-emerald-500/15 border-emerald-500 text-emerald-800 dark:text-emerald-300 shadow-2xs'
                                    : 'bg-amber-500/15 border-amber-500 text-amber-800 dark:text-amber-300 shadow-2xs'
                                  : 'bg-[var(--bg-surface)] border-[var(--border)] text-[var(--text-muted)]'
                              }`}
                            >
                              <div className="text-xs font-bold flex items-center justify-between">
                                <span>{opt.title}</span>
                                {selected && <CheckCircle2 size={13} />}
                              </div>
                              <p className="text-[10px] opacity-85 mt-0.5">{opt.desc}</p>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[var(--text-primary)] block">
                        Internal Admin Note <span className="text-[var(--text-muted)] font-normal">(Optional)</span>
                      </label>
                      <input
                        type="text"
                        value={addBuilderForm.adminNote}
                        onChange={(e) => setAddBuilderForm({ ...addBuilderForm, adminNote: e.target.value })}
                        placeholder="Optional internal audit note..."
                        className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] focus:border-brand focus:bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] outline-none transition-all"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Sticky Modal Footer */}
              <div className="px-3 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:p-4 border-t border-[var(--border)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
                {addBuilderStep > 1 ? (
                  <button
                    type="button"
                    disabled={isCreatingBuilder}
                    onClick={() => setAddBuilderStep((prev) => Math.max(1, prev - 1))}
                    className="h-9 px-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                  >
                    <ChevronLeft size={14} />
                    <span>Back</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isCreatingBuilder}
                    onClick={closeAddBuilderModal}
                    className="h-9 px-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                )}

                {addBuilderStep < 3 ? (
                  <button
                    key="builder-next-step"
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      handleNextBuilderStep();
                    }}
                    className="h-9 px-4 rounded-xl bg-brand hover:bg-brand-dark text-white text-xs font-bold shadow-xs flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
                  >
                    <span>Next Step</span>
                    <ChevronRight size={14} />
                  </button>
                ) : (
                  <button
                    key="builder-submit-btn"
                    type="submit"
                    disabled={isCreatingBuilder}
                    className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 disabled:opacity-60"
                  >
                    <ShieldCheck size={14} />
                    <span>
                      {isCreatingBuilder
                        ? (editingBuilderId ? 'Saving Changes...' : 'Creating Builder...')
                        : editingBuilderId
                          ? 'Save Builder Changes'
                          : addBuilderForm.builderVerificationStatus === 'approved'
                            ? 'Create & Publish Live'
                            : 'Save to Pending Audit'}
                    </span>
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>), document.body)
      )}

      {/* ── 15. ADD / EDIT PROPERTY & PROJECT 5-STEP MOBILE-PARITY WIZARD MODAL ── */}
      {isAddListingOpen && (
        createPortal((<div
          onClick={(e) => { if (e.target === e.currentTarget && !isCreatingListing) closeAddListingModal(); }}
          className="listing-viewport-overlay fixed inset-0 z-[70] bg-black/55 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
        >
          <div role="dialog" aria-modal="true" aria-labelledby="listing-wizard-title" className="w-full min-w-0 max-h-[100dvh] max-sm:h-dvh sm:max-h-[92dvh] sm:max-w-3xl bg-[var(--bg-surface)] sm:border border-[var(--border)] sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-[var(--border)] bg-[var(--bg-muted)]/30 flex items-start justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  editingListingId
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                    : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                }`}>
                  {editingListingId ? <Pencil size={17} /> : <Plus size={18} strokeWidth={2.5} />}
                </div>
                <div className="min-w-0">
                  <h3 id="listing-wizard-title" className="text-sm font-bold text-[var(--text-primary)]">
                    {editingListingId ? 'Edit' : 'Add'} {addListingForm.itemType === 'project' ? 'Developer Project' : 'Builder Property'}<span className="hidden sm:inline"> (Step {addListingStep} of 5)</span>
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)] sm:truncate">
                    {editingListingId
                      ? 'Full 5-step mobile-parity editor • Update specs, BHK pricing, landmarks & media'
                      : 'Mobile-app 5-step developer submission flow • Publishes directly under selected builder'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isCreatingListing}
                onClick={closeAddListingModal}
                aria-label="Close listing form"
                 className="min-h-11 min-w-11 inline-grid place-items-center sm:min-h-0 sm:min-w-0 p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              >
                <X size={16} />
              </button>
            </div>

            {/* 5-Step Progress Indicator Bar */}
            <div className="shrink-0 space-y-2 border-b border-[var(--border)] px-4 pb-3 pt-2 sm:hidden">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--text-primary)]">{['Basic & RERA', 'Property Specs', 'Amenities & Nearby', 'Media & Plans', 'Publish Review'][addListingStep - 1]}</span>
                <span className="text-[var(--text-muted)]">Step {addListingStep} of 5</span>
              </div>
              <nav aria-label="Listing steps" className="grid grid-cols-5 gap-1">
                {['Basic & RERA', 'Property Specs', 'Amenities & Nearby', 'Media & Plans', 'Publish Review'].map((label, index) => {
                  const step = index + 1;
                  return <button
                    key={label}
                    type="button"
                    aria-label={`Step ${step}: ${label}`}
                    aria-current={step === addListingStep ? 'step' : undefined}
                    onClick={() => {
                      if (step < addListingStep || (step > addListingStep && validateAddListingStep(addListingStep))) setAddListingStep(step);
                    }}
                    className="flex min-h-8 items-center rounded-lg focus-visible:outline-2 focus-visible:outline-brand"
                  >
                    <span className={`h-1.5 w-full rounded-full ${step <= addListingStep ? 'bg-brand' : 'bg-[var(--bg-muted)]'}`} />
                  </button>;
                })}
              </nav>
            </div>
            <div className="hidden sm:flex px-4 sm:px-5 py-2.5 border-b border-[var(--border)] bg-[var(--bg-muted)]/15 items-center gap-1.5 overflow-x-auto custom-scrollbar shrink-0">
              {[
                { num: 1, label: 'Basic & RERA' },
                { num: 2, label: 'Property Specs' },
                { num: 3, label: 'Amenities & Nearby' },
                { num: 4, label: 'Media & Plans' },
                { num: 5, label: 'Publish Review' },
              ].map((s, idx) => {
                const isDone = addListingStep > s.num;
                const isActive = addListingStep === s.num;
                return (
                  <React.Fragment key={s.num}>
                    <button
                      type="button"
                      onClick={() => {
                        if (s.num < addListingStep) setAddListingStep(s.num);
                        else if (s.num > addListingStep && validateAddListingStep(addListingStep)) setAddListingStep(s.num);
                      }}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                        isActive
                          ? 'bg-brand text-white shadow-2xs'
                          : isDone
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25'
                            : 'bg-[var(--bg-muted)] text-[var(--text-muted)]'
                      }`}
                    >
                      <span className={`w-4 h-4 rounded-full text-[10px] flex items-center justify-center font-extrabold ${
                        isActive ? 'bg-white text-brand' : isDone ? 'bg-emerald-600 text-white' : 'bg-[var(--bg-surface)]'
                      }`}>
                        {isDone ? '✓' : s.num}
                      </span>
                      <span>{s.label}</span>
                    </button>
                    {idx < 4 && <ChevronRight size={12} className="text-[var(--text-muted)] shrink-0" />}
                  </React.Fragment>
                );
              })}
            </div>

            <form onSubmit={handleCreateListingSubmit} className="flex flex-col flex-1 min-h-0">
              <div key={addListingStep} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-5 space-y-4 custom-scrollbar text-xs">
                {/* ──────── STEP 1: BASIC INFO, MULTIPLE RERA & LOCATION ──────── */}
                {addListingStep === 1 && (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-[var(--bg-muted)]/40 border border-[var(--border)]">
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[var(--text-primary)] block">
                          Target Builder <span className="text-rose-500">*</span>
                        </label>
                        <select
                          value={addListingForm.developerId}
                          onChange={(e) => {
                            const chosen = builders.find((b) => String(b._id) === String(e.target.value));
                            const chosenRera = chosen?.rawReraNumber || (chosen?.rera && chosen.rera !== 'Pending Check' ? chosen.rera : '');
                            setAddListingForm((prev) => ({
                              ...prev,
                              developerId: e.target.value,
                              reraList: prev.reraList?.[0]?.reraNumber
                                ? prev.reraList
                                : [{ name: 'Phase 1', reraNumber: chosenRera }],
                              city:
                                prev.city ||
                                (chosen?.cityOfOperation && chosen.cityOfOperation !== 'India'
                                  ? chosen.cityOfOperation
                                  : ''),
                            }));
                          }}
                          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] focus:border-brand text-xs text-[var(--text-primary)] outline-none cursor-pointer font-semibold"
                        >
                          {builders.map((b) => (
                            <option key={b._id} value={b._id}>
                              {b.companyName || b.name} ({b.cityOfOperation})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[var(--text-primary)] block">
                          Listing Type <span className="text-rose-500">*</span>
                        </label>
                        <div className="grid grid-cols-2 p-0.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)]">
                          {[
                            { key: 'project', label: 'Developer Project' },
                            { key: 'property', label: 'Builder Property' },
                          ].map((t) => (
                            <button
                              key={t.key}
                              type="button"
                              disabled={Boolean(editingListingId)}
                              onClick={() => setAddListingForm((prev) => ({ ...prev, itemType: t.key }))}
                              className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all ${
                                editingListingId ? 'cursor-not-allowed opacity-80' : 'cursor-pointer'
                              } ${
                                addListingForm.itemType === t.key
                                  ? 'bg-brand text-white shadow-2xs'
                                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              {t.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2 space-y-1">
                        <label className="text-[11px] font-semibold text-[var(--text-primary)] block">
                          {addListingForm.itemType === 'project' ? 'Project Name' : 'Property Title'} <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={addListingForm.title}
                          onChange={(e) => setAddListingForm({ ...addListingForm, title: e.target.value })}
                          placeholder={addListingForm.itemType === 'project' ? 'e.g. Skyline Grandeur' : 'e.g. 3 BHK Luxury Sky Villa'}
                          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] focus:border-brand focus:bg-[var(--bg-surface)] text-xs text-[var(--text-primary)] outline-none"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[var(--text-primary)] block">Category</label>
                        <select
                          value={addListingForm.category}
                          onChange={(e) => setAddListingForm({ ...addListingForm, category: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none cursor-pointer"
                        >
                          <option value="Residential">Residential</option>
                          <option value="Commercial">Commercial</option>
                          {addListingForm.itemType === 'project' && <option value="Mixed use">Mixed use</option>}
                        </select>
                      </div>
                    </div>

                    {addListingForm.itemType === 'project' ? (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-[var(--text-primary)] block">Project Stage</label>
                            <select
                              value={addListingForm.projectStatus}
                              onChange={(e) => setAddListingForm({ ...addListingForm, projectStatus: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none cursor-pointer"
                            >
                              <option value="Under Construction">Under Construction</option>
                              <option value="Ready to Move">Ready to Move</option>
                              <option value="New Launch">New Launch</option>
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-[var(--text-primary)] block">Launch Date</label>
                            <input
                              type="text"
                              value={addListingForm.launchDate}
                              onChange={(e) => setAddListingForm({ ...addListingForm, launchDate: e.target.value })}
                              placeholder="e.g. Jan 2025"
                              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-[var(--text-primary)] block">Project Tagline</label>
                            <input
                              type="text"
                              value={addListingForm.projectTagline}
                              onChange={(e) => setAddListingForm({ ...addListingForm, projectTagline: e.target.value })}
                              placeholder="e.g. Ultra-luxury sky living"
                              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-[var(--text-primary)] block">RERA Expiry Date</label>
                            <input
                              type="text"
                              value={addListingForm.reraExpiryDate}
                              onChange={(e) => setAddListingForm({ ...addListingForm, reraExpiryDate: e.target.value })}
                              placeholder="e.g. 31/12/2028"
                              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-[var(--text-primary)] block">Project Website</label>
                            <input
                              type="text"
                              value={addListingForm.projectWebsite}
                              onChange={(e) => setAddListingForm({ ...addListingForm, projectWebsite: e.target.value })}
                              placeholder="https://..."
                              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                            />
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-[var(--text-primary)] block">Property Type</label>
                          <select
                            value={addListingForm.propertyType}
                            onChange={(e) => setAddListingForm({ ...addListingForm, propertyType: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none cursor-pointer"
                          >
                            <option value="Apartment">Apartment</option>
                            <option value="Villa">Villa</option>
                            <option value="House">House</option>
                            <option value="Studio">Studio</option>
                            <option value="Plot">Plot</option>
                            <option value="Shop / Retail">Shop / Retail</option>
                            <option value="Office space">Office space</option>
                            <option value="Showroom">Showroom</option>
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-[var(--text-primary)] block">Listing For</label>
                          <select
                            value={addListingForm.listingFor}
                            onChange={(e) => setAddListingForm({ ...addListingForm, listingFor: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none cursor-pointer"
                          >
                            <option value="Sale">Sale</option>
                            <option value="Resale">Resale</option>
                            <option value="Rent">Rent</option>
                            <option value="Lease">Lease</option>
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-[var(--text-primary)] block">Possession</label>
                          <input
                            type="text"
                            value={addListingForm.possessionDate}
                            onChange={(e) => setAddListingForm({ ...addListingForm, possessionDate: e.target.value })}
                            placeholder="e.g. Ready to Move / Dec 2026"
                            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                          />
                        </div>
                      </div>
                    )}

                    {/* Multiple RERA Phases */}
                    <div className="p-3 rounded-xl bg-[var(--bg-muted)]/30 border border-[var(--border)] space-y-2.5">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-bold text-[var(--text-primary)]">
                          RERA Registrations (Phase-wise) {addListingForm.itemType === 'project' && <span className="text-rose-500">*</span>}
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setAddListingForm((prev) => ({
                              ...prev,
                              reraList: [...prev.reraList, { name: `Phase ${prev.reraList.length + 1}`, reraNumber: '' }],
                            }))
                          }
                          className="text-[10.5px] font-bold text-brand hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Plus size={12} /> Add RERA Phase
                        </button>
                      </div>
                      <div className="space-y-2">
                        {addListingForm.reraList.map((r, idx) => (
                          <div key={`rera-row-${idx}`} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                            <input
                              type="text"
                              value={r.name}
                              onChange={(e) => {
                                const val = e.target.value;
                                setAddListingForm((prev) => ({
                                  ...prev,
                                  reraList: prev.reraList.map((item, i) => (i === idx ? { ...item, name: val } : item)),
                                }));
                              }}
                              placeholder="Phase Name (e.g. Phase 1)"
                              className="sm:col-span-4 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                            />
                            <input
                              type="text"
                              value={r.reraNumber}
                              onChange={(e) => {
                                const val = e.target.value;
                                setAddListingForm((prev) => ({
                                  ...prev,
                                  reraList: prev.reraList.map((item, i) => (i === idx ? { ...item, reraNumber: val } : item)),
                                }));
                              }}
                              placeholder="RERA Registration Number (e.g. P51700012345)"
                              className="sm:col-span-7 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs font-mono text-[var(--text-primary)] outline-none"
                            />
                            <div className="sm:col-span-1 flex justify-end">
                              {addListingForm.reraList.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setAddListingForm((prev) => ({
                                      ...prev,
                                      reraList: prev.reraList.filter((_, i) => i !== idx),
                                    }))
                                  }
                                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                                  title="Remove phase"
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <section aria-label="Listing location" className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--bg-muted)]/30 px-3 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="text-[11px] font-semibold text-[var(--text-primary)]">
                          Listing location <span className="text-rose-500">*</span>
                        </div>
                        <button type="button" onClick={() => setIsProjectMapPickerOpen(true)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-brand/30 bg-brand/10 px-3 text-[11px] font-bold text-brand hover:bg-brand/15">
                          <MapPin size={13} /> {parseListingPin(addListingForm.latitude, addListingForm.longitude)
                            ? 'Change on Google Maps' : 'Choose on Google Maps'}
                        </button>
                      </div>
                      {hasCompleteListingAddress(addListingForm) && parseListingPin(addListingForm.latitude, addListingForm.longitude) ? (
                        <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          {[
                            ['Locality', addListingForm.locality],
                            ['City', addListingForm.city],
                            ['State', addListingForm.state],
                            ['Pincode', addListingForm.pincode],
                            ['Full address', addListingForm.fullAddress],
                          ].map(([label, value]) => (
                            <div key={label} className={`min-w-0 rounded-lg border border-[var(--border)] px-2.5 py-2 ${label === 'Full address' ? 'col-span-full' : ''}`}>
                              <dt className="text-[10px] text-[var(--text-muted)]">{label}</dt>
                              <dd className="mt-0.5 break-words text-xs font-medium text-[var(--text-primary)]">
                                {value || 'Not available'}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      ) : (
                        <p className="text-xs text-[var(--text-muted)]">Choose the exact site on Google Maps to fill the location details.</p>
                      )}
                    </section>

                  </>
                )}

                {/* ──────── STEP 2: BHK CONFIGURATIONS & PROJECT HIGHLIGHTS / SPECS ──────── */}
                {addListingStep === 2 && (
                  <>
                    {addListingForm.itemType === 'project' ? (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-[var(--text-primary)] block">Total Units { !editingListingId && <span className="text-rose-500">*</span>}</label>
                          <input
                            type="number"
                            min="0"
                            value={addListingForm.totalUnits}
                            onChange={(e) => setAddListingForm({ ...addListingForm, totalUnits: e.target.value })}
                            placeholder="e.g. 240"
                            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-[var(--text-primary)] block">Open Space (%)</label>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={addListingForm.openSpacePercentage}
                            onChange={(e) => setAddListingForm({ ...addListingForm, openSpacePercentage: e.target.value })}
                            placeholder="e.g. 70"
                            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-[var(--text-primary)] block">Towers</label>
                          <input
                            type="number"
                            min="1"
                            value={addListingForm.towers}
                            onChange={(e) => setAddListingForm({ ...addListingForm, towers: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-semibold text-[var(--text-primary)] block">Floors</label>
                          <input
                            type="text"
                            value={addListingForm.floors}
                            onChange={(e) => setAddListingForm({ ...addListingForm, floors: e.target.value })}
                            placeholder="e.g. G + 18"
                            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                          />
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-[var(--text-primary)] block">
                              Base Price (₹) <span className="text-rose-500">*</span>
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={addListingForm.price}
                              onChange={(e) => setAddListingForm({ ...addListingForm, price: e.target.value })}
                              placeholder="e.g. 8500000"
                              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] focus:border-brand text-xs font-mono text-[var(--text-primary)] outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-[var(--text-primary)] block">Bedrooms (BHK)</label>
                            <input
                              type="text"
                              value={addListingForm.bedrooms}
                              onChange={(e) => setAddListingForm({ ...addListingForm, bedrooms: e.target.value })}
                              placeholder="e.g. 3"
                              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-[var(--text-primary)] block">Carpet Area (sq.ft)</label>
                            <input
                              type="number"
                              min="0"
                              value={addListingForm.carpetArea}
                              onChange={(e) => setAddListingForm({ ...addListingForm, carpetArea: e.target.value })}
                              placeholder="e.g. 1250"
                              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-[var(--text-primary)] block">Built-up (sq.ft)</label>
                            <input
                              type="number"
                              min="0"
                              value={addListingForm.builtUpArea}
                              onChange={(e) => setAddListingForm({ ...addListingForm, builtUpArea: e.target.value })}
                              placeholder="e.g. 1550"
                              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-[var(--text-primary)] block">Total Floors</label>
                            <input
                              type="text"
                              value={addListingForm.totalFloors}
                              onChange={(e) => setAddListingForm({ ...addListingForm, totalFloors: e.target.value })}
                              placeholder="e.g. 14"
                              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-[var(--text-primary)] block">Furnishing</label>
                            <select
                              value={addListingForm.furnishing}
                              onChange={(e) => setAddListingForm({ ...addListingForm, furnishing: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none cursor-pointer"
                            >
                              <option value="Unfurnished">Unfurnished</option>
                              <option value="Semi-furnished">Semi-furnished</option>
                              <option value="Fully-furnished">Fully-furnished</option>
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-[var(--text-primary)] block">Facing</label>
                            <select
                              value={addListingForm.facingDirection}
                              onChange={(e) => setAddListingForm({ ...addListingForm, facingDirection: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none cursor-pointer"
                            >
                              <option value="">Any Facing</option>
                              <option value="East">East</option>
                              <option value="North">North</option>
                              <option value="West">West</option>
                              <option value="South">South</option>
                              <option value="NE">North-East</option>
                            </select>
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-semibold text-[var(--text-primary)] block">Parking</label>
                            <select
                              value={addListingForm.parking}
                              onChange={(e) => setAddListingForm({ ...addListingForm, parking: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none cursor-pointer"
                            >
                              <option value="1 covered">1 covered</option>
                              <option value="2 covered">2 covered</option>
                              <option value="Open">Open</option>
                              <option value="None">None</option>
                            </select>
                          </div>
                        </div>
                      </>
                    )}

                    <fieldset className="space-y-2 rounded-xl border border-[var(--border)] p-3">
                      <legend className="px-1 text-xs font-semibold text-[var(--text-primary)]">Possession date</legend>
                      <div className="flex flex-wrap gap-2">
                        {getPossessionDateOptions().map((option) => (
                          <button key={option} type="button" aria-pressed={addListingForm.possessionDate === option}
                            onClick={() => setAddListingForm((prev) => ({ ...prev, possessionDate: option }))}
                            className={`rounded-lg border px-3 py-2 text-xs ${addListingForm.possessionDate === option ? 'border-brand bg-brand/10 font-semibold text-brand' : 'border-[var(--border)] text-[var(--text-muted)] hover:border-brand/50'}`}>
                            {option}
                          </button>
                        ))}
                      </div>
                      <input type="text" aria-label="Custom possession date" value={addListingForm.possessionDate}
                        onChange={(event) => {
                          const possessionDate = event.target.value;
                          setAddListingForm((prev) => ({ ...prev, possessionDate }));
                        }}
                        placeholder="e.g. Dec 2027"
                        className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-muted)]/50 px-3 py-2 text-xs text-[var(--text-primary)] outline-none focus:border-brand sm:w-52"
                      />
                    </fieldset>

                    <section aria-label="Property approvals" className="rounded-xl border border-[var(--border)] bg-[var(--bg-muted)]/25 px-3">
                      {[
                        ['loanApproved', 'Loan approved property', 'Pre-approved home loans available'],
                        ['ocReceived', 'OC Received (Occupancy Certificate)', 'Authority approved for occupation'],
                        ['ccReceived', 'CC Received (Completion Certificate)', 'Building completed according to the sanctioned plan'],
                        ...(addListingForm.itemType === 'property'
                          ? [['keyHandover', 'Ready for Key Handover', 'Keys are ready to hand over to the buyer']]
                          : []),
                      ].map(([field, label, description]) => (
                        <label key={field} className="flex cursor-pointer items-center justify-between gap-3 border-b border-[var(--border)] py-3 last:border-b-0">
                          <span>
                            <span className="block text-xs font-semibold text-[var(--text-primary)]">{label}</span>
                            <span id={`listing-spec-${field}`} className="mt-0.5 block text-[11px] text-[var(--text-muted)]">{description}</span>
                          </span>
                          <span className="relative shrink-0">
                            <input type="checkbox" role="switch" aria-label={label} aria-describedby={`listing-spec-${field}`} className="peer sr-only"
                              checked={Boolean(addListingForm[field])}
                              onChange={(event) => {
                                const checked = event.target.checked;
                                setAddListingForm((prev) => ({ ...prev, [field]: checked }));
                              }}
                            />
                            <span aria-hidden="true" className="block h-6 w-11 rounded-full bg-slate-400 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-brand peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-brand peer-focus-visible:ring-offset-2" />
                          </span>
                        </label>
                      ))}
                    </section>

                    <h3 className="text-xs font-bold text-[var(--text-primary)]">Builder Configurations &amp; Inventory</h3>
                    <div className="p-3 rounded-xl bg-[var(--bg-muted)]/30 border border-[var(--border)] space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div>
                          <label className="text-[11px] font-bold text-[var(--text-primary)] block">
                            Multiple BHK Configurations &amp; Pricing {addListingForm.itemType === 'project' && !editingListingId && <span className="text-rose-500">*</span>}
                          </label>
                          <p className="text-[10px] text-[var(--text-muted)]">
                            Add 1 BHK, 2 BHK, 3 BHK variants (auto-displays price range in mobile app)
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setAddListingForm((prev) => ({
                              ...prev,
                              bhkConfigurations: [
                                ...prev.bhkConfigurations,
                                { bhkType: '2 BHK', carpetArea: '', minPrice: '', maxPrice: '', priceRangeText: '', availableUnits: '', planFile: null },
                              ],
                            }))
                          }
                          className="text-[10.5px] font-bold text-brand hover:underline flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Plus size={12} /> Add BHK Option
                        </button>
                      </div>

                      <div className="space-y-2">
                        {addListingForm.bhkConfigurations.length === 0 && (
                          <div className="rounded-lg border border-dashed border-[var(--border)] px-3 py-5 text-center">
                            <p className="text-xs font-semibold text-[var(--text-primary)]">No BHK options added yet</p>
                            <p className="mt-1 text-[11px] text-[var(--text-muted)]">Add a unit type and its pricing.</p>
                          </div>
                        )}
                        {addListingForm.bhkConfigurations.map((bhk, idx) => (
                          <div key={`bhk-row-${idx}`} className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] space-y-2">
                            <div className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-center">
                              <input
                                type="text"
                                value={bhk.bhkType}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setAddListingForm((prev) => ({
                                    ...prev,
                                    bhkConfigurations: prev.bhkConfigurations.map((row, i) => (i === idx ? { ...row, bhkType: val } : row)),
                                  }));
                                }}
                                placeholder="2 BHK"
                                className="sm:col-span-2 px-2 py-1.5 rounded-lg bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs font-semibold text-[var(--text-primary)] outline-none"
                              />
                              <input
                                type="number"
                                min="0"
                                value={bhk.carpetArea}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setAddListingForm((prev) => ({
                                    ...prev,
                                    bhkConfigurations: prev.bhkConfigurations.map((row, i) => (i === idx ? { ...row, carpetArea: val } : row)),
                                  }));
                                }}
                                placeholder="Sq.ft"
                                className="sm:col-span-2 px-2 py-1.5 rounded-lg bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                              />
                              <input
                                type="number"
                                min="0"
                                value={bhk.minPrice}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setAddListingForm((prev) => ({
                                    ...prev,
                                    bhkConfigurations: prev.bhkConfigurations.map((row, i) => (i === idx ? { ...row, minPrice: val } : row)),
                                  }));
                                }}
                                placeholder={addListingForm.itemType === 'project' ? 'Min Price ₹' : 'Price ₹'}
                                className="sm:col-span-3 px-2 py-1.5 rounded-lg bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs font-mono text-[var(--text-primary)] outline-none"
                              />
                              {addListingForm.itemType === 'project' ? (
                                <>
                                  <input
                                    type="number"
                                    min="0"
                                    value={bhk.maxPrice}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setAddListingForm((prev) => ({
                                        ...prev,
                                        bhkConfigurations: prev.bhkConfigurations.map((row, i) => (i === idx ? { ...row, maxPrice: val } : row)),
                                      }));
                                    }}
                                    placeholder="Max Price ₹"
                                    className="sm:col-span-3 px-2 py-1.5 rounded-lg bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs font-mono text-[var(--text-primary)] outline-none"
                                  />
                                  <input
                                    type="number"
                                    min="0"
                                    value={bhk.availableUnits}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setAddListingForm((prev) => ({
                                        ...prev,
                                        bhkConfigurations: prev.bhkConfigurations.map((row, i) => (i === idx ? { ...row, availableUnits: val } : row)),
                                      }));
                                    }}
                                placeholder={addListingForm.itemType === 'project' && !editingListingId ? 'Units *' : 'Units'}
                                    className="sm:col-span-1 px-2 py-1.5 rounded-lg bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                                  />
                                </>
                              ) : (
                                <label className="sm:col-span-4 px-2 py-1.5 rounded-lg bg-[var(--bg-muted)]/60 border border-dashed border-[var(--border)] text-[10.5px] font-semibold text-brand cursor-pointer truncate flex items-center gap-1">
                                  <Upload size={11} className="shrink-0" />
                                  <span className="truncate">
                                    {bhk.planFile ? bhk.planFile.name : bhk.existingPlanImage ? 'Saved Plan ✓ (Replace)' : 'Floor Plan'}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/*,.pdf"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0] || null;
                                      setAddListingForm((prev) => ({
                                        ...prev,
                                        bhkConfigurations: prev.bhkConfigurations.map((row, i) => (i === idx ? { ...row, planFile: f } : row)),
                                      }));
                                    }}
                                  />
                                </label>
                              )}
                              <div className="sm:col-span-1 flex justify-end">
                                {(addListingForm.bhkConfigurations.length > 1 || !editingListingId || addListingForm.itemType === 'property') && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setAddListingForm((prev) => ({
                                        ...prev,
                                        bhkConfigurations: prev.bhkConfigurations.filter((_, i) => i !== idx),
                                      }))
                                    }
                                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                                    title="Remove BHK row"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                )}
                              </div>
                            </div>
                            {addListingForm.itemType === 'project' && (
                              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--border)]/60">
                                <label className="flex-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg-muted)]/60 border border-dashed border-[var(--border)] hover:border-brand text-[10.5px] font-semibold text-brand cursor-pointer truncate flex items-center gap-1.5">
                                  <Upload size={11} className="shrink-0" />
                                  <span className="truncate">
                                    {bhk.planFile
                                      ? bhk.planFile.name
                                      : bhk.existingPlanImage
                                      ? 'Saved BHK Floor Plan ✓ (Replace)'
                                      : 'Upload BHK Floor Plan (Image / PDF)'}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/*,.pdf"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0] || null;
                                      setAddListingForm((prev) => ({
                                        ...prev,
                                        bhkConfigurations: prev.bhkConfigurations.map((row, i) => (i === idx ? { ...row, planFile: f } : row)),
                                      }));
                                      e.target.value = '';
                                    }}
                                  />
                                </label>
                                {(bhk.existingPlanImage || bhk.planFile) && (
                                  <div className="flex items-center gap-1 shrink-0">
                                    {bhk.existingPlanImage && !bhk.planFile && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openDocumentPreview(
                                            getDocumentUrl(bhk.existingPlanImage),
                                            `${bhk.bhkType || 'BHK'} Floor Plan`
                                          )
                                        }
                                        className="px-2 py-1 rounded-lg bg-brand/10 text-brand text-[10.5px] font-semibold hover:bg-brand/20 cursor-pointer"
                                      >
                                        View
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setAddListingForm((prev) => ({
                                          ...prev,
                                          bhkConfigurations: prev.bhkConfigurations.map((row, i) =>
                                            i === idx ? { ...row, planFile: null, existingPlanImage: '' } : row
                                          ),
                                        }))
                                      }
                                      className="px-2 py-1 rounded-lg text-[10.5px] font-semibold text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                                    >
                                      Remove
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Installments Option for Builder Property */}
                    {addListingForm.itemType === 'property' && (
                      <div className="p-3 rounded-xl bg-[var(--bg-muted)]/30 border border-[var(--border)] space-y-2.5">
                        <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-bold text-[var(--text-primary)]">
                          <input
                            type="checkbox"
                            checked={Boolean(addListingForm.allowInstallments)}
                            onChange={(e) => setAddListingForm({ ...addListingForm, allowInstallments: e.target.checked })}
                            className="rounded border-[var(--border)] text-brand"
                          />
                          <span>Enable Builder Installment / Payment Plan</span>
                        </label>
                        {addListingForm.allowInstallments && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              value={addListingForm.installmentDetails.downPaymentPercentage}
                              onChange={(e) =>
                                setAddListingForm((prev) => ({
                                  ...prev,
                                  installmentDetails: { ...prev.installmentDetails, downPaymentPercentage: e.target.value },
                                }))
                              }
                              placeholder="Down Payment %"
                              className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                            />
                            <input
                              type="number"
                              min="1"
                              value={addListingForm.installmentDetails.numberOfInstallments}
                              onChange={(e) =>
                                setAddListingForm((prev) => ({
                                  ...prev,
                                  installmentDetails: { ...prev.installmentDetails, numberOfInstallments: e.target.value },
                                }))
                              }
                              placeholder="Installments Count"
                              className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                            />
                            <select
                              value={addListingForm.installmentDetails.installmentFrequency}
                              onChange={(e) =>
                                setAddListingForm((prev) => ({
                                  ...prev,
                                  installmentDetails: { ...prev.installmentDetails, installmentFrequency: e.target.value },
                                }))
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none cursor-pointer"
                            >
                              <option value="Monthly">Monthly</option>
                              <option value="Quarterly">Quarterly</option>
                              <option value="Milestone-based">Milestone-based</option>
                              <option value="Yearly">Yearly</option>
                            </select>
                            <input
                              type="number"
                              min="0"
                              step="0.1"
                              value={addListingForm.installmentDetails.interestRate}
                              onChange={(e) =>
                                setAddListingForm((prev) => ({
                                  ...prev,
                                  installmentDetails: { ...prev.installmentDetails, interestRate: e.target.value },
                                }))
                              }
                              placeholder="Interest % (0=Free)"
                              className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}

                {/* ──────── STEP 3: AMENITIES CHIPS, LANDMARKS & DESCRIPTION ──────── */}
                {addListingStep === 3 && (
                  <>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-bold text-[var(--text-primary)] block">
                          Select Amenities ({addListingForm.amenities.length} selected)
                        </label>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {[...new Set([...LISTING_AMENITY_PRESETS, ...(addListingForm.amenities || [])])].map((am) => {
                          const selected = addListingForm.amenities.includes(am);
                          return (
                            <button
                              key={am}
                              type="button"
                              onClick={() => toggleListingAmenity(am)}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
                                selected
                                  ? 'bg-brand text-white border-brand shadow-2xs'
                                  : 'bg-[var(--bg-muted)]/60 text-[var(--text-secondary)] border-[var(--border)] hover:border-brand/50'
                              }`}
                            >
                              {selected ? '✓ ' : '+ '}
                              {am}
                            </button>
                          );
                        })}
                      </div>
                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          value={addListingForm.customAmenityInput}
                          onChange={(e) => setAddListingForm({ ...addListingForm, customAmenityInput: e.target.value })}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddCustomAmenity();
                            }
                          }}
                          placeholder="Add custom amenity (e.g. Helipad, Amphitheatre)..."
                          className="flex-1 px-3 py-1.5 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleAddCustomAmenity}
                          className="px-3 py-1.5 rounded-xl bg-[var(--bg-muted)] hover:bg-brand hover:text-white border border-[var(--border)] text-xs font-bold cursor-pointer transition-colors"
                        >
                          Add
                        </button>
                      </div>
                    </div>

                    {addListingForm.itemType === 'project' && (
                      <>
                        <div className="p-3 rounded-xl bg-[var(--bg-muted)]/30 border border-[var(--border)] space-y-2.5">
                          <div className="flex items-center justify-between">
                            <label className="text-[11px] font-bold text-[var(--text-primary)]">
                              Nearby Landmarks & Connectivity
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                setAddListingForm((prev) => ({
                                  ...prev,
                                  nearbyLandmarks: [...prev.nearbyLandmarks, { locationName: '', distance: '' }],
                                }))
                              }
                              className="text-[10.5px] font-bold text-brand hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <Plus size={12} /> Add Landmark
                            </button>
                          </div>
                          <div className="space-y-2">
                            {addListingForm.nearbyLandmarks.map((lm, idx) => (
                              <div key={`lm-row-${idx}`} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                                <input
                                  type="text"
                                  value={lm.locationName}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setAddListingForm((prev) => ({
                                      ...prev,
                                      nearbyLandmarks: prev.nearbyLandmarks.map((row, i) =>
                                        i === idx ? { ...row, locationName: val } : row
                                      ),
                                    }));
                                  }}
                                  placeholder="Landmark Name (e.g. Metro Station / NH-58 / School)"
                                  className="sm:col-span-7 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                                />
                                <input
                                  type="text"
                                  value={lm.distance}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setAddListingForm((prev) => ({
                                      ...prev,
                                      nearbyLandmarks: prev.nearbyLandmarks.map((row, i) =>
                                        i === idx ? { ...row, distance: val } : row
                                      ),
                                    }));
                                  }}
                                  placeholder="Distance (e.g. 1.2 km)"
                                  className="sm:col-span-4 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                                />
                                <div className="sm:col-span-1 flex justify-end">
                                  {addListingForm.nearbyLandmarks.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setAddListingForm((prev) => ({
                                          ...prev,
                                          nearbyLandmarks: prev.nearbyLandmarks.filter((_, i) => i !== idx),
                                        }))
                                      }
                                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                                      title="Remove landmark"
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-[var(--text-primary)]">
                          <input
                            type="checkbox"
                            checked={Boolean(addListingForm.vastuCompliant)}
                            onChange={(e) => setAddListingForm({ ...addListingForm, vastuCompliant: e.target.checked })}
                            className="rounded border-[var(--border)] text-brand"
                          />
                          <span>100% Vastu Compliant Project Layout</span>
                        </label>
                      </>
                    )}

                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-[var(--text-primary)] block">
                        Project / Property Description
                      </label>
                      <textarea
                        rows={4}
                        value={addListingForm.description}
                        onChange={(e) => setAddListingForm({ ...addListingForm, description: e.target.value })}
                        placeholder="Highlight architectural specs, USPs, connectivity advantages, neighborhood lifestyle..."
                        className="w-full p-3 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] focus:border-brand text-xs text-[var(--text-primary)] outline-none resize-none"
                      />
                    </div>
                  </>
                )}

                {/* ──────── STEP 4: PHOTOS, SHORT VIDEOS & STATUTORY PLANS ──────── */}
                {addListingStep === 4 && (
                  <>
                    {/* Photos */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-bold text-[var(--text-primary)] block">
                          Project / Property Photos (max 10)
                        </label>
                        <span className="text-[10px] text-[var(--text-muted)]">
                          {addListingForm.mediaFiles.length}/10 selected
                        </span>
                      </div>
                      <label className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-dashed border-[var(--border)] hover:border-brand bg-[var(--bg-muted)]/30 hover:bg-brand/5 cursor-pointer transition-colors">
                        <Upload size={14} className="text-brand" />
                        <span className="text-xs font-semibold text-[var(--text-secondary)]">
                          Upload exterior, interior & elevation photos
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={(e) => {
                            handleAddListingFiles(e.target.files);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {(addListingForm.existingMediaUrls?.length > 0 || addListingForm.mediaFiles.length > 0) && (
                        <div className="flex flex-wrap gap-2">
                          {(addListingForm.existingMediaUrls || []).map((url, idx) => (
                            <div key={`existing-img-${idx}`} className="relative w-16 h-16 rounded-xl overflow-hidden border border-emerald-500/40 bg-[var(--bg-muted)]">
                              <img src={getDocumentUrl(url)} alt="saved" className="w-full h-full object-cover" />
                              <span className="absolute bottom-0 left-0 right-0 text-[8px] font-bold bg-black/65 text-white text-center">Saved</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setAddListingForm((prev) => ({
                                    ...prev,
                                    existingMediaUrls: prev.existingMediaUrls.filter((_, i) => i !== idx),
                                  }))
                                }
                                className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-rose-600 cursor-pointer"
                                title="Remove saved photo"
                              >
                                <X size={10} />
                              </button>
                            </div>
                          ))}
                          {addListingForm.mediaFiles.map((item, idx) => (
                            <div key={`${item.file?.name}-${idx}`} className="relative w-16 h-16 rounded-xl overflow-hidden border border-[var(--border)] bg-[var(--bg-muted)]">
                              <img src={item.preview} alt="preview" className="w-full h-full object-cover" />
                              <button
                                type="button"
                                onClick={() => removeAddListingPhoto(idx)}
                                className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-rose-600 cursor-pointer"
                                title="Remove photo"
                              >
                                <X size={10} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Short Videos */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-bold text-[var(--text-primary)] block">
                          Short Videos / Walkthroughs (max 3)
                        </label>
                        <span className="text-[10px] text-[var(--text-muted)]">
                          {(addListingForm.existingVideoUrls?.length || 0) + addListingForm.videoFiles.length}/3 total
                        </span>
                      </div>
                      <label className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-dashed border-[var(--border)] hover:border-brand bg-[var(--bg-muted)]/30 hover:bg-brand/5 cursor-pointer transition-colors">
                        <Film size={14} className="text-brand" />
                        <span className="text-xs font-semibold text-[var(--text-secondary)]">
                          Upload MP4 / MOV walkthrough reels
                        </span>
                        <input
                          type="file"
                          accept="video/*"
                          multiple
                          className="hidden"
                          onChange={(e) => {
                            handleAddListingVideos(e.target.files);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      {(addListingForm.existingVideoUrls?.length > 0 || addListingForm.videoFiles.length > 0) && (
                        <div className="space-y-1.5">
                          {(addListingForm.existingVideoUrls || []).map((vUrl, idx) => (
                            <div key={`existing-vid-${idx}`} className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-[11px]">
                              <a href={getDocumentUrl(vUrl)} target="_blank" rel="noreferrer" className="truncate font-medium text-emerald-700 dark:text-emerald-300 hover:underline">
                                Saved Video #{idx + 1}
                              </a>
                              <button
                                type="button"
                                onClick={() =>
                                  setAddListingForm((prev) => ({
                                    ...prev,
                                    existingVideoUrls: prev.existingVideoUrls.filter((_, i) => i !== idx),
                                  }))
                                }
                                className="text-rose-500 hover:text-rose-600 cursor-pointer ml-2"
                                title="Remove saved video"
                              >
                                <X size={13} />
                              </button>
                            </div>
                          ))}
                          {addListingForm.videoFiles.map((v, idx) => (
                            <div key={`${v.name}-${idx}`} className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-[var(--bg-muted)]/60 border border-[var(--border)] text-[11px]">
                              <span className="truncate font-medium text-[var(--text-primary)]">{v.name}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  setAddListingForm((prev) => ({
                                    ...prev,
                                    videoFiles: prev.videoFiles.filter((_, i) => i !== idx),
                                  }))
                                }
                                className="text-rose-500 hover:text-rose-600 cursor-pointer ml-2"
                              >
                                <X size={13} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Project Plans & Brochure */}
                    {addListingForm.itemType === 'project' && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                        {[
                          { key: 'masterPlanFile', existingKey: 'existingMasterPlanUrl', label: 'Master Plan (Img/PDF)', accept: 'image/*,.pdf' },
                          { key: 'floorPlanFile', existingKey: 'existingFloorPlanUrl', label: 'Typical Floor Plan (Img/PDF)', accept: 'image/*,.pdf' },
                          { key: 'brochureFile', existingKey: 'existingBrochureUrl', label: 'E-Brochure (PDF)', accept: '.pdf,image/*' },
                        ].map((doc) => {
                          const fileObj = addListingForm[doc.key];
                          const savedUrl = addListingForm[doc.existingKey];
                          return (
                            <div key={doc.key} className="space-y-1">
                              <div className="flex items-center justify-between gap-1">
                                <label className="text-[11px] font-semibold text-[var(--text-primary)] block">{doc.label}</label>
                                {savedUrl && !fileObj && (
                                  <a
                                    href={getDocumentUrl(savedUrl)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-[10px] font-bold text-emerald-600 hover:underline"
                                  >
                                    Saved ✓
                                  </a>
                                )}
                              </div>
                              <label className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-dashed border-[var(--border)] hover:border-brand bg-[var(--bg-muted)]/30 cursor-pointer text-[11px]">
                                <span className="truncate text-[var(--text-secondary)]">
                                  {fileObj ? fileObj.name : savedUrl ? 'Replace saved file...' : 'Choose file...'}
                                </span>
                                <Upload size={12} className="text-brand shrink-0" />
                                <input
                                  type="file"
                                  accept={doc.accept}
                                  className="hidden"
                                  onChange={(e) =>
                                    setAddListingForm((prev) => ({
                                      ...prev,
                                      [doc.key]: e.target.files?.[0] || null,
                                    }))
                                  }
                                />
                              </label>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}

                {/* ──────── STEP 5: PUBLISH STATUS, ADMIN NOTE & SUMMARY ──────── */}
                {addListingStep === 5 && (
                  <>
                    <div className="p-3.5 rounded-xl bg-[var(--bg-muted)]/40 border border-[var(--border)] space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-brand">
                        Submission Review Summary
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-[11px]">
                        <div>
                          <span className="text-[var(--text-muted)] block text-[10px]">Builder</span>
                          <strong className="text-[var(--text-primary)]">
                            {builders.find((b) => String(b._id) === String(addListingForm.developerId))?.companyName || 'Selected Builder'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[var(--text-muted)] block text-[10px]">Listing Type</span>
                          <strong className="text-[var(--text-primary)]">
                            {addListingForm.itemType === 'project' ? 'Developer Project' : 'Builder Property'}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[var(--text-muted)] block text-[10px]">Title</span>
                          <strong className="text-[var(--text-primary)]">{addListingForm.title}</strong>
                        </div>
                        <div>
                          <span className="text-[var(--text-muted)] block text-[10px]">Location</span>
                          <strong className="text-[var(--text-primary)]">
                            {addListingForm.fullAddress}
                          </strong>
                        </div>
                        <div>
                          <span className="text-[var(--text-muted)] block text-[10px]">RERA Phases</span>
                          <strong className="text-[var(--text-primary)]">
                            {addListingForm.reraList.filter((r) => r.reraNumber.trim()).length} added
                          </strong>
                        </div>
                        <div>
                          <span className="text-[var(--text-muted)] block text-[10px]">BHK & Media</span>
                          <strong className="text-[var(--text-primary)]">
                            {addListingForm.bhkConfigurations.filter((b) => b.bhkType.trim()).length} BHK • {(addListingForm.existingMediaUrls?.length || 0) + addListingForm.mediaFiles.length} Photos • {(addListingForm.existingVideoUrls?.length || 0) + addListingForm.videoFiles.length} Videos
                          </strong>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[var(--text-primary)] block">Publish Status</label>
                        <select
                          value={addListingForm.approvalStatus}
                          onChange={(e) => setAddListingForm({ ...addListingForm, approvalStatus: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none cursor-pointer font-semibold"
                        >
                          <option value="approved">Approved & Live Immediately</option>
                          <option value="pending">Save to Pending Audit Queue</option>
                          {editingListingId && <option value="rejected">Rejected / Archived</option>}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11px] font-semibold text-[var(--text-primary)] block">Admin Note (Internal Only)</label>
                        <input
                          type="text"
                          value={addListingForm.adminNote}
                          onChange={(e) => setAddListingForm({ ...addListingForm, adminNote: e.target.value })}
                          placeholder="Optional internal audit note..."
                          className="w-full px-3 py-2 rounded-xl bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs text-[var(--text-primary)] outline-none"
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="px-3 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))] sm:p-4 border-t border-[var(--border)] bg-[var(--bg-surface)] flex items-center justify-between gap-2 shrink-0">
                <div>
                  {addListingStep > 1 && (
                    <button
                      type="button"
                      disabled={isCreatingListing}
                      onClick={() => setAddListingStep((prev) => Math.max(1, prev - 1))}
                      className="min-h-11 sm:min-h-9 px-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1 cursor-pointer transition-colors disabled:opacity-50"
                    >
                      <ChevronLeft size={14} />
                      <span>Back</span>
                    </button>
                  )}
                </div>

                <div className="flex min-w-0 items-center justify-end gap-2 max-sm:flex-1">
                  <button
                    type="button"
                    disabled={isCreatingListing}
                    onClick={closeAddListingModal}
                    className="min-h-11 sm:min-h-9 px-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] text-xs font-semibold text-[var(--text-muted)]  hover:text-[var(--text-primary)] cursor-pointer transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  {addListingStep < 5 ? (
                    <button
                      key="listing-next-step"
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        handleNextListingStep();
                      }}
                      className="min-h-11 sm:min-h-9 px-3 sm:px-4 min-w-0 justify-center max-sm:flex-1 rounded-xl bg-brand hover:bg-brand-dark text-white text-xs font-bold shadow-xs flex items-center gap-1.5 cursor-pointer transition-all active:scale-95"
                    >
                      <span>Next Step</span>
                      <ChevronRight size={14} />
                    </button>
                  ) : (
                    <button
                      key="listing-submit-btn"
                      type="submit"
                      disabled={isCreatingListing}
                      className="min-h-11 sm:min-h-9 px-3 sm:px-4 min-w-0 justify-center max-sm:flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 disabled:opacity-60"
                    >
                      <ShieldCheck size={14} />
                      <span>
                        {isCreatingListing
                          ? (editingListingId ? 'Saving Changes...' : 'Uploading & Publishing...')
                          : editingListingId
                            ? `Save ${addListingForm.itemType === 'project' ? 'Project' : 'Property'} Changes`
                            : addListingForm.approvalStatus === 'approved'
                              ? `Create & Publish ${addListingForm.itemType === 'project' ? 'Project' : 'Property'}`
                              : `Save ${addListingForm.itemType === 'project' ? 'Project' : 'Property'} Draft`}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>), document.body)
      )}
      {/* ── 17. EDIT TARGET CHOOSER MODAL (Builder vs Projects / Properties) ── */}
      <ProjectLocationPicker
        open={isProjectMapPickerOpen}
        onClose={() => setIsProjectMapPickerOpen(false)}
        onSelect={({ latitude, longitude, address }) => {
          setAddListingForm((prev) => ({ ...prev, ...address, latitude: String(latitude), longitude: String(longitude) }));
          setIsProjectMapPickerOpen(false);
        }}
        latitude={addListingForm.latitude}
        longitude={addListingForm.longitude}
        locality={addListingForm.locality}
        city={addListingForm.city}
        state={addListingForm.state}
        fullAddress={addListingForm.fullAddress}
        pincode={addListingForm.pincode}
      />
      {editTargetBuilder && (() => {
        const targetListings = getBuilderListings(editTargetBuilder);
        return (
          createPortal((<div
            onClick={(e) => { if (e.target === e.currentTarget) setEditTargetBuilder(null); }}
            className="listing-viewport-overlay fixed inset-0 z-[70] bg-black/55 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
          >
            <div className="w-full min-w-0 max-h-[100dvh] max-sm:h-dvh sm:max-h-[85dvh] sm:max-w-lg bg-[var(--bg-surface)] sm:border border-[var(--border)] sm:rounded-2xl shadow-2xl overflow-hidden flex flex-col">
              <div className="p-4 border-b border-[var(--border)] bg-[var(--bg-muted)]/30 flex items-start justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <Pencil size={17} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-[var(--text-primary)] truncate">
                      Edit — {editTargetBuilder.companyName || editTargetBuilder.name}
                    </h3>
                    <p className="text-[11px] text-[var(--text-muted)] truncate">
                      Choose whether to edit Builder Profile or one of their Projects / Properties
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditTargetBuilder(null)}
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-muted)] transition-colors cursor-pointer shrink-0"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-4 space-y-4 overflow-y-auto custom-scrollbar text-xs">
                {/* Option 1: Edit Builder Profile */}
                <button
                  type="button"
                  onClick={() => {
                    const target = editTargetBuilder;
                    setEditTargetBuilder(null);
                    openEditBuilderModal(target);
                  }}
                  className="w-full p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/[0.06] hover:bg-amber-500/15 flex items-center justify-between gap-3 text-left transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <HardHat size={17} />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[var(--text-primary)] group-hover:text-amber-700 dark:group-hover:text-amber-300">
                        Edit Builder Profile & Verification Docs
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">
                        Company details, RERA/PAN/Logo, Bio & App Screen Live status
                      </div>
                    </div>
                  </div>
                  <ChevronRight size={15} className="text-amber-600 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                </button>

                {/* Option 2: Edit Builder's Projects & Properties */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      Edit Builder&apos;s Projects & Properties ({targetListings.all.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const target = editTargetBuilder;
                        setEditTargetBuilder(null);
                        openAddListingModal(target);
                      }}
                      className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={12} /> Add New
                    </button>
                  </div>

                  {targetListings.all.length === 0 ? (
                    <div className="p-5 rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg-muted)]/30 text-center space-y-2">
                      <p className="text-xs text-[var(--text-muted)]">
                        Is builder ke paas abhi koi Project ya Property listed nahi hai.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          const target = editTargetBuilder;
                          setEditTargetBuilder(null);
                          openAddListingModal(target);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus size={12} /> Add Property / Project
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1 custom-scrollbar">
                      {targetListings.all.map((item) => (
                        <div key={item._id || item.id} className="flex items-stretch gap-2">
                          <button
                          type="button"
                          onClick={() => {
                            setEditTargetBuilder(null);
                            openEditInventoryModal(item);
                          }}
                          className="min-w-0 flex-1 p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-muted)]/30 hover:border-brand/60 hover:bg-brand/[0.04] flex items-center justify-between gap-2.5 text-left transition-all cursor-pointer group"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`text-[9.5px] font-bold px-2 py-0.5 rounded-md uppercase shrink-0 ${
                                item.itemType === 'project'
                                  ? 'bg-purple-500/15 text-purple-700 dark:text-purple-300'
                                  : 'bg-brand/15 text-brand'
                              }`}
                            >
                              {item.itemType === 'project' ? 'Project' : 'Property'}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[var(--text-primary)] group-hover:text-brand truncate">
                                {item.title}
                              </div>
                              <div className="text-[10.5px] text-[var(--text-muted)] truncate">
                                {item.location} • {item.status}
                              </div>
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400 shrink-0">
                            <Pencil size={11} /> Edit
                          </span>
                          </button>
                          {item.itemType === 'project' && (
                            <button
                              type="button"
                              title="Delete project"
                              aria-label={`Delete ${item.title}`}
                              onClick={() => setDeleteConfirm({ item, type: 'project' })}
                              className="w-10 shrink-0 rounded-xl border border-rose-500/25 bg-rose-500/10 text-rose-600 hover:bg-rose-500 hover:text-white transition-colors flex items-center justify-center"
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>), document.body)
        );
      })()}
    </div>
  );
}
