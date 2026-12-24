import { createPortal } from 'react-dom';
import './ListingWorkspace.css';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import AdminLoader from '../components/common/AdminLoader';
import SmoothImage from '../components/common/SmoothImage';
import API from '../api/api';
import { Badge } from '../components/ui/Badge';
import {
  Search,
  RefreshCw,
  MapPin,
  Building2,
  Clock,
  CheckCircle2,
  XCircle,
  X,
  Trash2,
  ShieldCheck,
  AlertCircle,
  Home,
  Eye,
  Check,
  ExternalLink,
  Download,
  Phone,
  Mail,
  Copy,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  FileText,
  Building,
  RotateCcw,
  Sparkles,
  Tag,
  Calendar,
  Layers,
  ArrowRight,
  Play,
  Film,
  Percent,
  BadgePercent,
  Coins,
  SlidersHorizontal,
  Info,
  TrendingUp,
  Star,
  Pencil,
  Upload,
  Plus,
  Image as ImageIcon,
  Key
} from 'lucide-react';

const QUICK_REJECTION_REASONS = [
  'Documents incomplete or missing',
  'Price or area specifications discrepancy',
  'Low quality or misleading photographs',
  'Physical address or location could not be verified',
  'RERA registration missing or unverified',
  'Duplicate property listing'
];

export default function PropertyVerification() {
  const [searchParams] = useSearchParams();

  // --- Pipeline & Data States ---
  const [activePipeline, setActivePipeline] = useState('properties'); // 'properties' | 'projects'
  const [properties, setProperties] = useState([]);
  const [projects, setProjects] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [lastSyncTime, setLastSyncTime] = useState('Just now');

  // --- Filter & Search States ---
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All'); // 'All' | 'Pending' | 'Approved' | 'Rejected' | 'Sold'
  const [showAllColumns, setShowAllColumns] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('ALL'); // 'ALL' | 'Residential' | 'Commercial' | 'Land'
  const [keyHandoverFilter, setKeyHandoverFilter] = useState(false);
  const [togglingKeyHandoverId, setTogglingKeyHandoverId] = useState(null);
  // --- Sliding Switch Refs & Geometry States ---
  const pipelineTabRefs = useRef({});
  const [pipelineIndicatorStyle, setPipelineIndicatorStyle] = useState({ left: 4, width: 0, opacity: 0 });

  const statusTabRefs = useRef({});
  const [statusIndicatorStyle, setStatusIndicatorStyle] = useState({ left: 0, width: 0, opacity: 0 });

  // --- Drawer & Selection States ---
  const [selectedItem, setSelectedItem] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [activeDrawerTab, setActiveDrawerTab] = useState('overview'); // 'overview' | 'docs' | 'gallery'

  // --- Action & Modal States ---
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [selectedRejectReason, setSelectedRejectReason] = useState(QUICK_REJECTION_REASONS[0]);
  const [customRejectNote, setCustomRejectNote] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Admin Property Sale Management States (Requirement 15)
  const [showMarkSoldModal, setShowMarkSoldModal] = useState(false);
  const [markSoldDays, setMarkSoldDays] = useState(3);
  const [markSoldNotes, setMarkSoldNotes] = useState('');
  const [showConfirmSaleModal, setShowConfirmSaleModal] = useState(false);
  const [confirmSaleAction, setConfirmSaleAction] = useState('confirm'); // 'confirm' | 'cancel'
  const [confirmSaleNotes, setConfirmSaleNotes] = useState('');

  // ── 📅 Expected Possession Date Edit States ──
  const [isEditingPossession, setIsEditingPossession] = useState(false);
  const [newPossessionDate, setNewPossessionDate] = useState('');
  const [isSavingPossession, setIsSavingPossession] = useState(false);

  // ── ✏️ Review Drawer In-Page Live Edit States ──
  const [isDrawerEditing, setIsDrawerEditing] = useState(false);
  const [drawerEditForm, setDrawerEditForm] = useState(null);
  const [isUploadingMedia, setIsUploadingMedia] = useState(false);
  const [mediaUrlInput, setMediaUrlInput] = useState('');
  const galleryFileInputRef = useRef(null);

  // ── ✏️ Edit Listing Info Modal States ──
  const [showEditModal, setShowEditModal] = useState(false);
  const [editTargetItem, setEditTargetItem] = useState(null);
  const [isSavingListing, setIsSavingListing] = useState(false);
  const [activeEditTab, setActiveEditTab] = useState('basic'); // 'basic' | 'pricing' | 'location' | 'specs' | 'legal' | 'seller'
  const [editFormData, setEditFormData] = useState({
    title: '',
    category: 'Residential',
    listingFor: 'Sale',
    propertyType: 'Apartment',
    price: 0,
    securityDeposit: 0,
    maintenanceCharges: 0,
    locality: '',
    city: '',
    fullAddress: '',
    pincode: '',
    bedrooms: '',
    bathrooms: '',
    carpetArea: '',
    builtUpArea: '',
    floorNo: '',
    totalFloors: '',
    furnishing: 'Unfurnished',
    facingDirection: '',
    parking: '',
    availableFrom: '',
    possessionDate: '',
    reraNumber: '',
    ocReceived: false,
    ccReceived: false,
    keyHandover: false,
    description: '',
    adminNote: '',
    amenities: '',
    ownerName: '',
    ownerPhone: '',
    ownerEmail: '',
    listingAs: 'Owner',
    totalUnits: '',
    floors: '',
    towers: '',
  });

  // ── 💎 Admin Commission & Platform Discount Approval Modal States ──
  const [showCommissionModal, setShowCommissionModal] = useState(false);
  const [commissionModalTarget, setCommissionModalTarget] = useState(null);
  const [isModalApprovalMode, setIsModalApprovalMode] = useState(true); // true = approving, false = updating existing
  const [commissionForm, setCommissionForm] = useState({
    type: 'percentage', // 'percentage' | 'fixed'
    rate: 2,
    fixedAmount: 0,
    discountEnabled: false,
    discountType: 'percentage', // 'percentage' | 'fixed'
    discountValue: 0,
    notes: '',
  });

  // ── 🌟 Property Investment Score Modal States ──
  const [showScoreModal, setShowScoreModal] = useState(false);
  const [editingScoreItem, setEditingScoreItem] = useState(null);
  const [isSavingScore, setIsSavingScore] = useState(false);
  const [scoreForm, setScoreForm] = useState({
    connectivity: 8.0,
    rentalPotential: 8.0,
    growthPotential: 8.0,
    familyLiving: 8.0,
    futureDemand: 8.0,
  });

  // --- Lightbox States ---
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [activeLightboxIndex, setActiveLightboxIndex] = useState(0);

  // --- Toast Notification State ---
  const [toast, setToast] = useState(null);
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const formatCurrency = (val) => {
    if (!val || isNaN(val)) return '0';
    const num = Number(val);
    if (num >= 10000000) return `₹${(num / 10000000).toFixed(2).replace(/\.00$/, '')} Cr`;
    if (num >= 100000) return `₹${(num / 100000).toFixed(2).replace(/\.00$/, '')} L`;
    return `₹${num.toLocaleString('en-IN')}`;
  };

  const copyToClipboard = (text, label) => {
    if (!text || text === 'N/A') return;
    navigator.clipboard?.writeText(text);
    showToast(`${label} copied to clipboard!`, 'info');
  };

  // --- Data Mappers ---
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
        decoded.includes('contenttype=video') ||
        decoded.includes('uploads%2fvideo') ||
        decoded.includes('uploads/video')
      );
    } catch (_) {
      return /\.(mp4|webm|mov|m4v|mkv|avi|3gp)/i.test(url) || url.toLowerCase().includes('video');
    }
  };

  const mapPropertyToUi = (p) => {
    const rawImages = Array.isArray(p.images) && p.images.length > 0 ? p.images : (Array.isArray(p.photos) ? p.photos : []);
    const rawVideos = Array.isArray(p.videos) ? p.videos : (Array.isArray(p.propertyVideos) ? p.propertyVideos : []);

    const pureImages = rawImages.filter(u => !isVideoUrl(u));
    const allVideos = [...rawVideos, ...rawImages.filter(u => isVideoUrl(u))];

    const carpet = Number(p.carpetArea) || 0;
    const priceNum = Number(p.price) || 0;
    const pricePerSqFt = carpet > 0 && priceNum > 0
      ? `₹${Math.round(priceNum / carpet).toLocaleString('en-IN')}/sq.ft`
      : null;

    // Multiple BHK Configurations: BHK, Price, Carpet Area, and Floor Plan Image/PDF
    const bhkConfigurations = Array.isArray(p.bhkConfigurations)
      ? p.bhkConfigurations
          .map((b) => {
            const plan = b.planImage || b.planImageUrl || b.floorPlan || b.floorPlanUrl || b.pdfUrl || b.planPdf || null;
            const isPdf = typeof plan === 'string' && (plan.toLowerCase().includes('.pdf') || plan.toLowerCase().includes('application/pdf'));
            return {
              bhk: b.bhk || b.bhkType || '',
              bhkType: b.bhkType || b.bhk || '',
              price: Number(b.price || b.minPrice) || 0,
              minPrice: Number(b.minPrice || b.price) || 0,
              maxPrice: Number(b.maxPrice || b.minPrice || b.price) || 0,
              priceRangeText: b.priceRangeText || '',
              availableUnits: Number(b.availableUnits) || 0,
              carpetArea: b.carpetArea ? Number(b.carpetArea) : null,
              planImage: plan,
              floorPlan: plan,
              isPdf,
            };
          })
          .filter((b) => b.bhk && b.price > 0)
      : [];

    const bhkFloorPlans = bhkConfigurations
      .filter((b) => Boolean(b.planImage))
      .map((b) => ({
        url: b.planImage,
        type: b.isPdf ? 'pdf' : 'image',
        label: `${b.bhk} Floor Plan`,
        bhk: b.bhk,
      }));

    const gallery = Array.isArray(p.gallery) && p.gallery.length > 0
      ? p.gallery
      : [
          ...pureImages.map(url => ({ url, type: 'image' })),
          ...allVideos.map(url => ({ url, type: 'video' })),
          ...bhkFloorPlans,
        ];

    let priceDisplay = formatCurrency(p.price);
    if (bhkConfigurations.length > 1) {
      const prices = bhkConfigurations.map((b) => b.price).filter(Boolean);
      if (prices.length > 1) {
        const minP = Math.min(...prices);
        const maxP = Math.max(...prices);
        priceDisplay = `${formatCurrency(minP)} - ${formatCurrency(maxP)}`;
      }
    }

    const bhkDisplay = p.bhkSummary ||
      (bhkConfigurations.length > 0
        ? [...new Set(bhkConfigurations.map((b) => b.bhk))].join(', ')
        : (p.bedrooms ? `${p.bedrooms} BHK` : null));

    const isSoldListing = Boolean(p.isSold || p.saleStatus === 'sold');
    const isPendingSale = p.saleStatus === 'marked_as_sold';

    return {
      _id: p._id,
      id: p.submissionId || `PROP-${p._id.slice(-4).toUpperCase()}`,
      submissionId: p.submissionId || '',
      title: p.title || 'Untitled Property',
      category: p.category || 'Residential',
      propertyType: p.propertyType || 'Apartment',
      bhk: bhkDisplay,
      bathrooms: p.bathrooms ? `${p.bathrooms} Bath` : null,
      bhkConfigurations,
      hasMultipleBhk: bhkConfigurations.length > 0,
      listingFor: p.listingFor || 'Sale',
      ownerName: p.owner?.companyName || p.owner?.name || 'Private Owner',
      ownerRole: p.listingAs || (p.owner?.role === 'builder' ? 'Builder' : p.owner?.role === 'agent' ? 'Agent' : 'Owner'),
      ownerPhone: p.owner?.phone || 'N/A',
      ownerEmail: p.owner?.email || 'N/A',
      ownerVerified: Boolean(p.owner?.isVerified),
      location: [p.locality, p.city].filter(Boolean).join(', ') || p.city || 'Gurugram',
      fullAddress: p.fullAddress || '',
      locality: p.locality || '',
      city: p.city || 'Gurugram',
      pincode: p.pincode || '',
      price: priceDisplay,
      priceVal: priceNum,
      pricePerSqFt,
      maintenanceCharges: p.maintenanceCharges > 0 ? `₹${Number(p.maintenanceCharges).toLocaleString('en-IN')}/mo` : null,
      securityDeposit: p.listingFor !== 'Sale' && p.securityDeposit > 0 ? `₹${Number(p.securityDeposit).toLocaleString('en-IN')}` : null,
      area: p.builtUpArea ? `${p.builtUpArea} sq.ft` : (p.carpetArea ? `${p.carpetArea} sq.ft` : 'N/A'),
      carpetArea: p.carpetArea ? `${p.carpetArea} sq.ft` : null,
      furnishing: p.furnishing || 'Unfurnished',
      facing: p.facingDirection ? `${p.facingDirection} Facing` : null,
      floorInfo: p.floorNo ? `Floor ${p.floorNo}${p.totalFloors ? ` of ${p.totalFloors}` : ''}` : null,
      possessionDate: p.possessionDate ? String(p.possessionDate).trim() : '',
      parking: p.parking || null,
      ocReceived: Boolean(p.ocReceived),
      ccReceived: Boolean(p.ccReceived),
      keyHandover: Boolean(p.keyHandover),
      reraNumbers: Array.isArray(p.reraNumbers) && p.reraNumbers.length > 0
        ? p.reraNumbers.map((r, idx) => {
            if (typeof r === 'string') return { name: `Phase ${idx + 1}`, reraNumber: r };
            return { name: r.name || `Phase ${idx + 1}`, reraNumber: r.reraNumber || '' };
          }).filter(r => r.reraNumber)
        : (p.reraNumber ? [{ name: 'Phase 1', reraNumber: p.reraNumber }] : (p.propertyDocuments?.reraCertificate ? [{ name: 'Phase 1', reraNumber: p.propertyDocuments.reraCertificate }] : [])),
      reraNumber: (Array.isArray(p.reraNumbers) && p.reraNumbers[0]?.reraNumber) || (typeof p.reraNumbers?.[0] === 'string' ? p.reraNumbers[0] : '') || p.reraNumber || p.propertyDocuments?.reraCertificate || '',
      amenities: Array.isArray(p.amenities) ? p.amenities : [],
      status: isSoldListing
        ? 'Sold'
        : isPendingSale
        ? 'Marked as Sold'
        : p.approvalStatus === 'approved'
        ? 'Approved'
        : p.approvalStatus === 'rejected'
        ? 'Rejected'
        : 'Pending',
      approvalStatus: p.approvalStatus || 'pending',
      rejectionReason: p.rejectionReason || '',
      isLive: Boolean(p.isLive),
      isSold: isSoldListing,
      saleStatus: p.saleStatus || 'available',
      saleConfirmationDueDate: p.saleConfirmationDueDate || null,
      isPendingSaleConfirmation: isPendingSale,
      submittedDate: p.createdAt ? new Date(p.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A',
      createdAt: p.createdAt,
      images: pureImages,
      videos: allVideos,
      gallery,
      propertyDocuments: p.propertyDocuments || {},
      documents: Array.isArray(p.documents) ? p.documents : [],
      description: p.description || '',
      adminNote: p.adminNote || p.userNote || '',
      itemType: 'property',
      rawPrice: priceNum,
      rawTitle: p.title || '',
      rawCategory: p.category || 'Residential',
      rawPropertyType: p.propertyType || 'Apartment',
      rawListingFor: p.listingFor || 'Sale',
      rawCity: p.city || '',
      rawLocality: p.locality || '',
      rawFullAddress: p.fullAddress || '',
      rawPincode: p.pincode || '',
      rawBedrooms: p.bedrooms || '',
      rawBathrooms: p.bathrooms || '',
      rawCarpetArea: p.carpetArea || '',
      rawBuiltUpArea: p.builtUpArea || '',
      rawFloorNo: p.floorNo || '',
      rawTotalFloors: p.totalFloors || '',
      rawTotalUnits: p.totalUnits || '',
      rawTowers: p.towers || '',
      rawFurnishing: p.furnishing || 'Unfurnished',
      rawFacingDirection: p.facingDirection || '',
      rawParking: p.parking || '',
      rawAvailableFrom: p.availableFrom || '',
      rawPossessionDate: p.possessionDate || '',
      rawSecurityDeposit: p.securityDeposit || 0,
      rawMaintenanceCharges: p.maintenanceCharges || 0,
      rawDescription: p.description || '',
      rawAdminNote: p.adminNote || p.userNote || '',
      rawAmenities: Array.isArray(p.amenities) ? p.amenities : [],
      rawReraNumber: p.reraNumber || (Array.isArray(p.reraNumbers) && p.reraNumbers[0]?.reraNumber) || '',
      rawOcReceived: Boolean(p.ocReceived),
      rawCcReceived: Boolean(p.ccReceived),
      rawKeyHandover: Boolean(p.keyHandover),
      rawOwnerName: p.owner?.companyName || p.owner?.name || '',
      rawOwnerPhone: p.owner?.phone || '',
      rawOwnerEmail: p.owner?.email || '',
      rawListingAs: p.listingAs || '',
      _raw: p,
      adminCommission: p.adminCommission || { type: 'percentage', rate: 2, amount: Math.round((priceNum * 2) / 100) },
      commissionDiscount: p.commissionDiscount || {
        enabled: false,
        discountType: 'percentage',
        discountValue: 0,
        discountAmount: 0,
        netCommission: p.adminCommission?.amount || Math.round((priceNum * 2) / 100),
        discountOnCommissionOnly: true,
        notes: '',
      },
      userRole: p.userRole,
      postedByRole: p.postedByRole,
      listingAs: p.listingAs,
      investmentScore: p.investmentScore || {
        overall: 0,
        grade: 'Not Rated',
        metrics: {
          connectivity: 0,
          rentalPotential: 0,
          growthPotential: 0,
          familyLiving: 0,
          futureDemand: 0,
        },
      },
    };
  };

  const mapProjectToUi = (p) => {
    const rawPhotos = Array.isArray(p.projectPhotos) && p.projectPhotos.length > 0 ? p.projectPhotos : [];
    const rawVideos = Array.isArray(p.projectVideos) && p.projectVideos.length > 0 ? p.projectVideos : [];

    const pureImages = rawPhotos.filter(u => !isVideoUrl(u));
    const allVideos = [...rawVideos, ...rawPhotos.filter(u => isVideoUrl(u))];
    const gallery = Array.isArray(p.gallery) && p.gallery.length > 0
      ? p.gallery
      : [
          ...pureImages.map(url => ({ url, type: 'image' })),
          ...allVideos.map(url => ({ url, type: 'video' }))
        ];

    const bhkConfigs = (Array.isArray(p.bhkConfigurations) ? p.bhkConfigurations : []).map((b) => {
      const label = String(b?.bhkType || b?.bhk || '').trim();
      const minP = Number(b?.minPrice ?? b?.price) || 0;
      const maxP = Number(b?.maxPrice) || minP;
      return {
        ...b,
        bhk: label,
        bhkType: label,
        price: minP,
        minPrice: minP,
        maxPrice: maxP,
        carpetArea: b?.carpetArea !== undefined && b?.carpetArea !== null ? Number(b.carpetArea) : 0,
        planImage: b?.planImage || b?.floorPlanUrl || b?.floorPlan || '',
      };
    });
    const firstBhk = bhkConfigs.length > 0 ? bhkConfigs[0] : null;
    const bhkLabels = bhkConfigs
      .map((b) => String(b?.bhkType || b?.bhk || '').trim())
      .filter(Boolean)
      .map((lbl) => (/bhk/i.test(lbl) ? lbl : `${lbl} BHK`));
    const bhkAreas = bhkConfigs
      .map((b) => Number(b?.carpetArea))
      .filter((n) => !isNaN(n) && n > 0);
    const bhkAreaDisplay = bhkAreas.length > 0
      ? (Math.min(...bhkAreas) === Math.max(...bhkAreas)
          ? `${Math.min(...bhkAreas)} sq.ft`
          : `${Math.min(...bhkAreas)} - ${Math.max(...bhkAreas)} sq.ft`)
      : '';
    const minPrices = bhkConfigs
      .map((b) => Number(b?.minPrice))
      .filter((n) => !isNaN(n) && n > 0);
    const maxPrices = bhkConfigs
      .map((b) => Number(b?.maxPrice || b?.minPrice))
      .filter((n) => !isNaN(n) && n > 0);
    const lowestPrice = minPrices.length > 0 ? Math.min(...minPrices) : (Number(p.price) || 0);
    const highestPrice = maxPrices.length > 0 ? Math.max(...maxPrices) : lowestPrice;
    const priceDisplay = lowestPrice > 0
      ? (highestPrice > lowestPrice
          ? `${formatCurrency(lowestPrice)} - ${formatCurrency(highestPrice)}`
          : `${formatCurrency(lowestPrice)} onwards`)
      : 'Price on Request';

    return {
      _id: p._id,
      id: p.submissionId || `PRJ-${p._id.slice(-4).toUpperCase()}`,
      submissionId: p.submissionId || '',
      title: p.projectName || 'Untitled Project',
      category: p.projectType || 'Residential',
      propertyType: 'RERA Project',
      bhk: p.bhkSummary || (bhkLabels.length > 0 ? bhkLabels.join(', ') : null),
      bhkConfigurations: bhkConfigs,
      carpetArea: bhkAreaDisplay || null,
      floorInfo: p.floors ? String(p.floors).trim() : (p.totalFloors ? `${p.totalFloors} Floors` : 'N/A'),
      listingFor: 'Sale',
      ownerName: p.developerName || p.developer?.companyName || p.developer?.name || 'Developer Company',
      ownerRole: 'Builder / Developer',
      ownerPhone: p.developer?.phone || 'N/A',
      ownerEmail: p.developer?.email || 'N/A',
      ownerVerified: Boolean(p.developer?.isVerified),
      location: [p.locality || p.location?.locality, p.city || p.location?.city].filter(Boolean).join(', ') || 'Location unavailable',
      fullAddress: p.fullAddress || p.location?.address || '',
      locality: p.locality || p.location?.locality || '',
      city: p.city || p.location?.city || '',
      pincode: p.pincode || p.location?.pincode || '',
      price: priceDisplay,
      priceVal: lowestPrice,
      area: p.totalProjectArea || (p.projectArea ? `${p.projectArea} Acres` : 'N/A'),
      possessionDate: p.possessionDate ? String(p.possessionDate).trim() : '',
      reraNumbers: Array.isArray(p.reraNumbers) && p.reraNumbers.length > 0
        ? p.reraNumbers.map((r, idx) => {
            if (typeof r === 'string') return { name: `Phase ${idx + 1}`, reraNumber: r };
            return { name: r.name || `Phase ${idx + 1}`, reraNumber: r.reraNumber || '' };
          }).filter(r => r.reraNumber)
        : (p.reraProjectNumber || p.reraRegistrationNumber || p.reraNumber ? [{ name: 'Phase 1', reraNumber: p.reraProjectNumber || p.reraRegistrationNumber || p.reraNumber }] : []),
      reraNumber: (Array.isArray(p.reraNumbers) && p.reraNumbers[0]?.reraNumber) || (typeof p.reraNumbers?.[0] === 'string' ? p.reraNumbers[0] : '') || p.reraProjectNumber || p.reraRegistrationNumber || p.reraNumber || '',
      amenities: Array.isArray(p.amenities) ? p.amenities : [],
      status: p.isSold
        ? 'Sold'
        : p.status === 'approved' || p.approvalStatus === 'approved'
        ? 'Approved'
        : p.status === 'rejected' || p.approvalStatus === 'rejected'
        ? 'Rejected'
        : 'Pending',
      approvalStatus: p.status || p.approvalStatus || 'pending',
      rejectionReason: p.rejectionReason || '',
      isLive: Boolean(p.isLive),
      isSold: Boolean(p.isSold),
      saleStatus: p.saleStatus || (p.isSold ? 'sold' : 'available'),
      submittedDate: p.createdAt ? new Date(p.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'N/A',
      createdAt: p.createdAt,
      images: pureImages,
      videos: allVideos,
      gallery,
      projectDocuments: {
        reraCertificate: p.developer?.builderDocs?.reraCertificate || '',
        panCard: p.developer?.builderDocs?.panCard || '',
        masterPlanUrl: p.masterPlanUrl || '',
        floorPlanUrl: p.floorPlanUrl || '',
        brochureUrl: p.brochureUrl || '',
      },
      propertyDocuments: {
        reraCertificate: p.developer?.builderDocs?.reraCertificate || '',
        panCard: p.developer?.builderDocs?.panCard || '',
        masterPlanUrl: p.masterPlanUrl || '',
        floorPlanUrl: p.floorPlanUrl || '',
        brochureUrl: p.brochureUrl || '',
      },
      description: p.description || p.shortDescription || '',
      adminNote: p.adminNote || p.userNote || '',
      itemType: 'project',
      rawPrice: lowestPrice,
      rawTitle: p.projectName || '',
      rawCategory: p.projectType || 'Residential',
      rawPropertyType: 'RERA Project',
      rawListingFor: 'Sale',
      rawCity: p.location?.city || p.city || '',
      rawLocality: p.location?.locality || p.locality || '',
      rawFullAddress: p.location?.address || p.fullAddress || '',
      rawPincode: p.location?.pincode || p.pincode || '',
      rawPossessionDate: p.possessionDate || '',
      rawReraNumber: p.reraProjectNumber || p.reraRegistrationNumber || p.reraNumber || '',
      ocReceived: Boolean(p.ocReceived),
      ccReceived: Boolean(p.ccReceived),
      rawOcReceived: Boolean(p.ocReceived),
      rawCcReceived: Boolean(p.ccReceived),
      rawTotalUnits: p.totalUnits || '',
      rawFloors: p.floors || '',
      rawTowers: p.towers || '',
      rawDescription: p.description || p.shortDescription || '',
      rawAdminNote: p.adminNote || p.userNote || '',
      rawAmenities: Array.isArray(p.amenities) ? p.amenities : [],
      rawOwnerName: p.developerName || p.developer?.companyName || p.developer?.name || '',
      rawOwnerPhone: p.developer?.phone || '',
      rawOwnerEmail: p.developer?.email || '',
      _raw: p,
      investmentScore: p.investmentScore || {
        overall: 0,
        grade: 'Not Rated',
        metrics: {
          connectivity: 0,
          rentalPotential: 0,
          growthPotential: 0,
          familyLiving: 0,
          futureDemand: 0,
        },
      },
    };
  };

  // --- Data Fetching ---
  const fetchData = async (silent = false) => {
    if (!silent) setIsLoading(true);
    else setIsRefreshing(true);
    setError(null);

    try {
      const [propRes, projRes] = await Promise.allSettled([
        API.get('/admin/properties', { params: { limit: 1000 } }),
        API.get('/admin/projects', { params: { limit: 1000 } })
      ]);

      if (propRes.status === 'fulfilled' && propRes.value?.data?.status === 'success') {
        const raw = propRes.value.data.data?.properties || [];
        setProperties(raw.map(mapPropertyToUi));
      }

      if (projRes.status === 'fulfilled' && projRes.value?.data?.status === 'success') {
        const raw = projRes.value.data.data?.projects || [];
        setProjects(raw.map(mapProjectToUi));
      }

      setLastSyncTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    } catch (err) {
      console.error('Error fetching property approvals data:', err);
      setError('Could not connect to backend server. Please verify backend is running on port 5001.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // ── 🛡️ Helper to detect developer/builder listings (Pipeline Separation & 0% Commission Rule) ──
  const checkIsBuilder = (item) => {
    if (!item) return false;
    if (item.itemType === 'project') return true;
    const role = String(
      item.userRole ||
      item.ownerRole ||
      item.postedByRole ||
      item.listingAs ||
      item.owner?.role ||
      ''
    ).toLowerCase();
    return role.includes('builder') || role.includes('developer');
  };

  // Separate properties into regular (Owner & Agent) and Developer inventory
  const developerProperties = useMemo(() => {
    return properties.filter(p => checkIsBuilder(p));
  }, [properties]);

  const regularProperties = useMemo(() => {
    return properties.filter(p => !checkIsBuilder(p));
  }, [properties]);

  // Combined developer pipeline: builder township projects + all developer inventory properties
  const developerProjectsList = useMemo(() => {
    return [...developerProperties, ...projects].sort((a, b) => {
      const dateA = new Date(a.createdAt || 0).getTime();
      const dateB = new Date(b.createdAt || 0).getTime();
      return dateB - dateA;
    });
  }, [developerProperties, projects]);

  // Active list determination (Properties = Owner/Agent, Developer Projects = Builder projects & properties)
  const activeList = activePipeline === 'properties' ? regularProperties : developerProjectsList;

  // Handle direct navigation via URL params (from notifications/search/leads deep-links)
  useEffect(() => {
    const q = searchParams.get('search') || searchParams.get('q');
    const targetId = searchParams.get('id') || searchParams.get('propertyId');
    const pipelineParam = searchParams.get('pipeline') || searchParams.get('tab');

    if (pipelineParam === 'projects' || pipelineParam === 'properties') {
      setActivePipeline(pipelineParam);
    }

    if (q) setSearchQuery(q);

    if (targetId) {
      const cleanTarget = String(targetId).trim().toLowerCase();

      const isMatch = (item) => {
        if (!item) return false;
        const itemId = String(item._id || '').toLowerCase();
        const displayId = String(item.id || '').toLowerCase();
        const subId = String(item.submissionId || '').toLowerCase();
        const title = String(item.title || item.projectName || '').toLowerCase();

        if (
          itemId === cleanTarget ||
          displayId === cleanTarget ||
          subId === cleanTarget ||
          (subId && (subId.includes(cleanTarget) || cleanTarget.includes(subId))) ||
          (displayId && (displayId.includes(cleanTarget) || cleanTarget.includes(displayId))) ||
          title === cleanTarget
        ) {
          return true;
        }

        // Match normalized code or suffix (e.g. 81FC from #GBM-81FC or PROP-81FC)
        const normTarget = cleanTarget.replace(/^(#|gbm-|prop-|prj-)/g, '').trim();
        if (normTarget && normTarget.length >= 3) {
          if (itemId.endsWith(normTarget) || itemId.includes(normTarget)) return true;
          if (displayId.replace(/^(#|gbm-|prop-|prj-)/g, '').includes(normTarget)) return true;
          if (subId.includes(normTarget)) return true;
        }

        return false;
      };

      // Check prioritized pipeline first if specified
      const preferProjects = pipelineParam === 'projects';
      const firstCheck = preferProjects ? developerProjectsList : regularProperties;
      const secondCheck = preferProjects ? regularProperties : developerProjectsList;
      const firstPipeline = preferProjects ? 'projects' : 'properties';
      const secondPipeline = preferProjects ? 'properties' : 'projects';

      if (firstCheck.length > 0) {
        const found = firstCheck.find(isMatch);
        if (found) {
          setActivePipeline(firstPipeline);
          setSelectedItem(found);
          setIsDrawerOpen(true);
          setActiveDrawerTab('overview');
          return;
        }
      }

      if (secondCheck.length > 0) {
        const found = secondCheck.find(isMatch);
        if (found) {
          setActivePipeline(secondPipeline);
          setSelectedItem(found);
          setIsDrawerOpen(true);
          setActiveDrawerTab('overview');
        }
      }
    }
  }, [searchParams, regularProperties, developerProjectsList]);

  // Keyboard navigation for Lightbox
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (!lightboxOpen || !selectedItem) return;
      const gallery = selectedItem.gallery || [];
      if (gallery.length === 0) return;

      if (e.key === 'Escape') setLightboxOpen(false);
      if (e.key === 'ArrowLeft') {
        setActiveLightboxIndex(prev => (prev > 0 ? prev - 1 : gallery.length - 1));
      }
      if (e.key === 'ArrowRight') {
        setActiveLightboxIndex(prev => (prev < gallery.length - 1 ? prev + 1 : 0));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen, selectedItem]);

  // Real-time metric counts across active pipeline
  const counts = useMemo(() => {
    const pending = activeList.filter(p => p.status === 'Pending').length;
    const approved = activeList.filter(p => p.status === 'Approved').length;
    const rejected = activeList.filter(p => p.status === 'Rejected').length;
    const sold = activeList.filter(p => p.status === 'Sold').length;
    return {
      pending,
      approved,
      rejected,
      sold,
      total: activeList.length
    };
  }, [activeList]);

  // Semantic status tabs specification mapped directly from BADGES_UI_DESIGN_SYSTEM.md
  const statusTabs = useMemo(() => [
    {
      key: 'All',
      label: 'All Listings',
      count: counts.total,
      icon: Layers,
      activeBg: 'bg-[#ffc5bb] dark:bg-[#4f160e]',
      activeText: 'text-[#992211] dark:text-[#ff9b8a]',
      activeCountBg: 'bg-[#992211]/15 text-[#992211] dark:bg-[#ff9b8a]/25 dark:text-[#ff9b8a]'
    },
    {
      key: 'Pending',
      label: 'Needs Audit',
      count: counts.pending,
      icon: Clock,
      activeBg: 'bg-[#fef08a] dark:bg-[#4d3209]',
      activeText: 'text-[#78350f] dark:text-[#fef08a]',
      activeCountBg: 'bg-[#78350f]/15 text-[#78350f] dark:bg-[#fef08a]/25 dark:text-[#fef08a]'
    },
    {
      key: 'Approved',
      label: 'Live & Approved',
      count: counts.approved,
      icon: CheckCircle2,
      activeBg: 'bg-[#52c99b] dark:bg-[#1a4a38]',
      activeText: 'text-[#064e3b] dark:text-[#6ee7b7]',
      activeCountBg: 'bg-[#064e3b]/15 text-[#064e3b] dark:bg-[#6ee7b7]/25 dark:text-[#6ee7b7]'
    },
    {
      key: 'Rejected',
      label: 'Rejected',
      count: counts.rejected,
      icon: XCircle,
      activeBg: 'bg-[#fca5a5] dark:bg-[#521722]',
      activeText: 'text-[#701a2b] dark:text-[#fda4af]',
      activeCountBg: 'bg-[#701a2b]/15 text-[#701a2b] dark:bg-[#fda4af]/25 dark:text-[#fda4af]'
    },
    {
      key: 'Sold',
      label: 'Sold / Off-Market',
      count: counts.sold,
      icon: ShieldCheck,
      activeBg: 'bg-[#c4b5fd] dark:bg-[#3b1968]',
      activeText: 'text-[#4c1d95] dark:text-[#ddd6fe]',
      activeCountBg: 'bg-[#4c1d95]/15 text-[#4c1d95] dark:bg-[#ddd6fe]/25 dark:text-[#ddd6fe]'
    }
  ], [counts]);

  const activeStatusTab = useMemo(() => {
    return statusTabs.find(t => t.key === statusFilter) || statusTabs[0];
  }, [statusTabs, statusFilter]);

  // Update sliding indicator position on status filter change, counts change, or resize
  useEffect(() => {
    const updateIndicator = () => {
      const activeEl = statusTabRefs.current[statusFilter];
      if (activeEl) {
        setStatusIndicatorStyle({
          left: activeEl.offsetLeft,
          width: activeEl.offsetWidth,
          opacity: 1
        });
      }
    };

    updateIndicator();
    window.addEventListener('resize', updateIndicator);
    const timeout = setTimeout(updateIndicator, 50);
    return () => {
      window.removeEventListener('resize', updateIndicator);
      clearTimeout(timeout);
    };
  }, [statusFilter, statusTabs]);

  // Update pipeline indicator position on activePipeline change or resize
  useEffect(() => {
    const updatePipelineIndicator = () => {
      const activeEl = pipelineTabRefs.current[activePipeline];
      if (activeEl) {
        setPipelineIndicatorStyle({
          left: activeEl.offsetLeft,
          width: activeEl.offsetWidth,
          opacity: 1
        });
      }
    };

    updatePipelineIndicator();
    window.addEventListener('resize', updatePipelineIndicator);
    const timeout = setTimeout(updatePipelineIndicator, 50);
    return () => {
      window.removeEventListener('resize', updatePipelineIndicator);
      clearTimeout(timeout);
    };
  }, [activePipeline, regularProperties.length, developerProjectsList.length]);



  // Filtering Logic
  const filteredList = useMemo(() => {
    return activeList.filter(item => {
      // 1. Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const normQ = q.replace(/^(#|gbm-|prop-|prj-)/g, '').trim();
        const matches =
          item.title.toLowerCase().includes(q) ||
          item.id.toLowerCase().includes(q) ||
          (normQ && normQ.length >= 3 && item.id.toLowerCase().includes(normQ)) ||
          (normQ && normQ.length >= 3 && String(item._id || '').toLowerCase().includes(normQ)) ||
          item.location.toLowerCase().includes(q) ||
          item.city.toLowerCase().includes(q) ||
          item.ownerName.toLowerCase().includes(q) ||
          (item.reraNumber && item.reraNumber.toLowerCase().includes(q));
        if (!matches) return false;
      }

      // 2. Status Filter
      if (statusFilter !== 'All') {
        if (statusFilter === 'Pending' && item.status !== 'Pending') return false;
        if (statusFilter === 'Approved' && item.status !== 'Approved') return false;
        if (statusFilter === 'Rejected' && item.status !== 'Rejected') return false;
        if (statusFilter === 'Sold' && item.status !== 'Sold') return false;
      }

      // 3. Category Filter
      if (categoryFilter !== 'ALL') {
        if (item.category.toLowerCase() !== categoryFilter.toLowerCase()) return false;
      }

      // 4. Key Handover Filter
      if (keyHandoverFilter && !item.keyHandover) {
        return false;
      }

      return true;
    });
  }, [activeList, searchQuery, statusFilter, categoryFilter, keyHandoverFilter]);

  // --- Quick Toggle Key Handover Status ---
  const handleToggleKeyHandover = async (item, e) => {
    if (e) e.stopPropagation();
    if (!item || item.itemType === 'project') return;
    const nextVal = !Boolean(item.keyHandover);
    setTogglingKeyHandoverId(item._id);
    try {
      const res = await API.patch(`/admin/properties/${item._id}/key-handover`, { keyHandover: nextVal });
      if (res.data?.status === 'success') {
        const updatedVal = Boolean(res.data?.data?.keyHandover ?? nextVal);
        setProperties((prev) =>
          prev.map((p) => (p._id === item._id ? { ...p, keyHandover: updatedVal, rawKeyHandover: updatedVal } : p))
        );
        if (selectedItem?._id === item._id) {
          setSelectedItem((prev) => (prev ? { ...prev, keyHandover: updatedVal, rawKeyHandover: updatedVal } : prev));
        }
        setDrawerEditForm((prev) => (prev ? { ...prev, keyHandover: updatedVal } : prev));
        showToast(
          `Key handover updated to ${updatedVal ? 'Ready for Handover' : 'Not Ready'}`,
          updatedVal ? 'success' : 'info'
        );
      } else {
        showToast(res.data?.message || 'Failed to update key handover status.', 'error');
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Error updating key handover status.', 'error');
    } finally {
      setTogglingKeyHandoverId(null);
    }
  };

  // --- Status Update Actions ---
  const handleUpdateStatus = async (item, newStatus, reason = null) => {
    if (!item) return;
    setIsSubmittingAction(true);

    const apiStatus = newStatus === 'Approved' ? 'approved' : (newStatus === 'Rejected' ? 'rejected' : 'pending');
    const activeRemarks = reason || (newStatus === 'Rejected' ? selectedRejectReason : 'Verified & Approved by Admin');

    try {
      const endpoint = item.itemType === 'project'
        ? `/admin/projects/${item._id}/status`
        : `/admin/properties/${item._id}/status`;

      const res = await API.patch(endpoint, {
        approvalStatus: apiStatus,
        status: apiStatus,
        rejectionReason: activeRemarks
      });

      if (res.data?.status === 'success') {
        setShowRejectModal(false);
        setCustomRejectNote('');

        const statusMsg = newStatus === 'Approved'
          ? 'approved and published live!'
          : (newStatus === 'Rejected' ? 'marked as rejected.' : 'reset to pending.');
        showToast(`Listing ${item.id} ${statusMsg}`, newStatus === 'Approved' ? 'success' : 'info');

        // Immediately update local state
        const updateItem = (prevList) =>
          prevList.map(p => p._id === item._id ? { ...p, status: newStatus, approvalStatus: apiStatus, rejectionReason: activeRemarks } : p);

        if (item.itemType === 'project') setProjects(updateItem);
        else setProperties(updateItem);

        if (selectedItem?._id === item._id) {
          setSelectedItem(prev => ({ ...prev, status: newStatus, approvalStatus: apiStatus, rejectionReason: activeRemarks }));
        }

        // Trigger real-time sync for sidebar counters!
        window.dispatchEvent(new CustomEvent('admin-data-sync'));
      } else {
        showToast(res.data?.message || 'Failed to update status.', 'error');
      }
    } catch (err) {
      console.error('Status update error:', err);
      showToast(err?.response?.data?.message || 'Failed to update status on server.', 'error');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  // ── 📊 Real-time Live Financial Calculations for Commission & Discount Modal ──
  const computedCommission = useMemo(() => {
    if (!commissionModalTarget) {
      return {
        price: 0,
        grossCommission: 0,
        discountAmount: 0,
        netCommission: 0,
        sellerPayout: 0,
        effectiveBuyerPrice: 0,
        isBuilder: false,
      };
    }

    const price = Number(commissionModalTarget.rawPrice || commissionModalTarget.priceVal) || 0;
    const isBuilder = checkIsBuilder(commissionModalTarget);

    let grossCommission = 0;
    if (commissionForm.type === 'percentage') {
      const rate = Math.max(0, Number(commissionForm.rate) || 0);
      grossCommission = Math.round((price * rate) / 100);
    } else {
      grossCommission = Math.max(0, Math.round(Number(commissionForm.fixedAmount) || 0));
    }

    let discountAmount = 0;
    if (commissionForm.discountEnabled && grossCommission > 0) {
      const val = Number(commissionForm.discountValue) || 0;
      if (commissionForm.discountType === 'percentage') {
        const pct = Math.min(100, Math.max(0, val));
        discountAmount = Math.round((grossCommission * pct) / 100);
      } else {
        discountAmount = Math.round(Math.min(grossCommission, Math.max(0, val)));
      }
    }

    const netCommission = Math.max(0, grossCommission - discountAmount);
    // CRITICAL: The discount is strictly deducted from Admin Commission, NOT on property price!
    const sellerPayout = price;
    const effectiveBuyerPrice = Math.max(0, price - discountAmount);

    return {
      price,
      grossCommission,
      discountAmount,
      netCommission,
      sellerPayout,
      effectiveBuyerPrice,
      isBuilder,
    };
  }, [commissionModalTarget, commissionForm]);

  // Open modal for approving property or editing existing commission discount
  const openApprovalAndCommissionModal = (item, isApprovalMode = true) => {
    if (!item) return;
    setCommissionModalTarget(item);
    setIsModalApprovalMode(isApprovalMode);

    const price = Number(item.rawPrice || item.priceVal) || 0;
    const isBuilder = checkIsBuilder(item);

    const comm = item.adminCommission || {};
    const commType = comm.type === 'fixed' ? 'fixed' : 'percentage';
    const hasConfiguredRate = comm.rate !== undefined && comm.rate !== null && Number(comm.rate) > 0;
    const commRate = hasConfiguredRate ? Number(comm.rate) : (isBuilder ? 0 : 2);
    const commFixed = comm.amount ? comm.amount : Math.round((price * commRate) / 100);

    const disc = item.commissionDiscount || {};
    const discEnabled = Boolean(disc.enabled);
    const discType = disc.discountType === 'fixed' ? 'fixed' : 'percentage';
    const discVal = disc.discountValue || 0;
    const discNotes = disc.notes || '';

    setCommissionForm({
      type: commType,
      rate: commRate,
      fixedAmount: commFixed,
      discountEnabled: discEnabled,
      discountType: discType,
      discountValue: discVal,
      notes: discNotes,
    });

    setShowCommissionModal(true);
  };

  // Intercept approval action: properties open the commission discount modal; projects approve directly
  const handleApproveClick = (item) => {
    if (!item) return;
    if (item.itemType === 'project') {
      handleUpdateStatus(item, 'Approved');
    } else {
      openApprovalAndCommissionModal(item, true);
    }
  };

  // ── 🚀 Save Commission & Discount Settings (Approve or Update via API) ──
  const handleSaveCommissionDiscount = async (approveListing = true) => {
    if (!commissionModalTarget) return;
    setIsSubmittingAction(true);

    try {
      const price = Number(commissionModalTarget.rawPrice || commissionModalTarget.priceVal) || 0;

      const adminCommissionPayload = {
        type: commissionForm.type,
        rate: commissionForm.type === 'percentage' ? Number(commissionForm.rate) || 0 : 0,
        amount: computedCommission.grossCommission,
      };

      const commissionDiscountPayload = {
        enabled: Boolean(commissionForm.discountEnabled),
        discountType: commissionForm.discountType,
        discountValue: Number(commissionForm.discountValue) || 0,
        discountAmount: computedCommission.discountAmount,
        netCommission: computedCommission.netCommission,
        discountOnCommissionOnly: true,
        notes: (commissionForm.notes || '').trim(),
      };

      let res;
      if (isModalApprovalMode || approveListing) {
        // Approval endpoint: PATCH /api/admin/properties/:id/status
        res = await API.patch(`/admin/properties/${commissionModalTarget._id}/status`, {
          approvalStatus: 'approved',
          status: 'approved',
          adminCommission: adminCommissionPayload,
          commissionDiscount: commissionDiscountPayload,
        });
      } else {
        // Dedicated edit endpoint: PATCH /api/admin/properties/:id/commission-discount
        res = await API.patch(`/admin/properties/${commissionModalTarget._id}/commission-discount`, {
          adminCommission: adminCommissionPayload,
          commissionDiscount: commissionDiscountPayload,
        });
      }

      if (res.data?.status === 'success') {
        const updatedProp = res.data?.data?.property;
        const msg = isModalApprovalMode || approveListing
          ? `Listing ${commissionModalTarget.id} approved and live with platform commission settings!`
          : `Commission discount settings saved for listing ${commissionModalTarget.id}!`;

        showToast(msg, 'success');

        // Immediately update local properties list
        setProperties((prev) =>
          prev.map((p) => {
            if (p._id === commissionModalTarget._id) {
              return {
                ...p,
                status: 'Approved',
                approvalStatus: 'approved',
                isLive: true,
                adminCommission: updatedProp?.adminCommission || adminCommissionPayload,
                commissionDiscount: updatedProp?.commissionDiscount || commissionDiscountPayload,
              };
            }
            return p;
          })
        );

        // Update selected drawer item if currently open
        if (selectedItem?._id === commissionModalTarget._id) {
          setSelectedItem((prev) => ({
            ...prev,
            status: 'Approved',
            approvalStatus: 'approved',
            isLive: true,
            adminCommission: updatedProp?.adminCommission || adminCommissionPayload,
            commissionDiscount: updatedProp?.commissionDiscount || commissionDiscountPayload,
          }));
        }

        setShowCommissionModal(false);
        setCommissionModalTarget(null);
        window.dispatchEvent(new CustomEvent('admin-data-sync'));
      } else {
        showToast(res.data?.message || 'Failed to update commission settings.', 'error');
      }
    } catch (err) {
      console.error('Commission discount submission error:', err);
      showToast(err?.response?.data?.message || 'Failed to update property commission settings.', 'error');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  // ── 🌟 Investment Score Form Handlers ─────────────────────────────────────
  const openScoreModal = (item) => {
    if (!item) return;
    const cur = item.investmentScore?.metrics || item.investmentScore || {};
    setScoreForm({
      connectivity: cur.connectivity !== undefined && cur.connectivity !== null && cur.connectivity !== ''
        ? Number(cur.connectivity)
        : 8.0,
      rentalPotential: cur.rentalPotential !== undefined && cur.rentalPotential !== null && cur.rentalPotential !== ''
        ? Number(cur.rentalPotential)
        : 8.0,
      growthPotential: cur.growthPotential !== undefined && cur.growthPotential !== null && cur.growthPotential !== ''
        ? Number(cur.growthPotential)
        : 8.0,
      familyLiving: cur.familyLiving !== undefined && cur.familyLiving !== null && cur.familyLiving !== ''
        ? Number(cur.familyLiving)
        : 8.0,
      futureDemand: cur.futureDemand !== undefined && cur.futureDemand !== null && cur.futureDemand !== ''
        ? Number(cur.futureDemand)
        : 8.0,
    });
    setEditingScoreItem(item);
    setShowScoreModal(true);
  };

  const computedOverallScore = useMemo(() => {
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

  const computedScoreGrade = useMemo(() => {
    if (!computedOverallScore || computedOverallScore <= 0) return 'Not Rated';
    if (computedOverallScore >= 8.0) return 'Excellent';
    if (computedOverallScore >= 6.5) return 'Good';
    if (computedOverallScore >= 5.0) return 'Average';
    return 'Below Average';
  }, [computedOverallScore]);

  const handleSaveScore = async () => {
    if (!editingScoreItem) return;
    setIsSavingScore(true);
    try {
      const payload = {
        connectivity: Math.min(10, Math.max(0, Number(scoreForm.connectivity) || 0)),
        rentalPotential: Math.min(10, Math.max(0, Number(scoreForm.rentalPotential) || 0)),
        growthPotential: Math.min(10, Math.max(0, Number(scoreForm.growthPotential) || 0)),
        familyLiving: Math.min(10, Math.max(0, Number(scoreForm.familyLiving) || 0)),
        futureDemand: Math.min(10, Math.max(0, Number(scoreForm.futureDemand) || 0)),
      };

      const endpoint = editingScoreItem.itemType === 'project'
        ? `/admin/projects/${editingScoreItem._id}/investment-score`
        : `/admin/properties/${editingScoreItem._id}/investment-score`;

      const res = await API.put(endpoint, payload);
      if (res.data?.status === 'success') {
        showToast('Property investment score updated successfully!', 'success');
        const updatedScore = res.data.data?.investmentScore;

        const isMatch = (item) =>
          String(item._id) === String(editingScoreItem._id) ||
          String(item.id) === String(editingScoreItem.id) ||
          String(item.submissionId) === String(editingScoreItem.submissionId);

        const updateItemInList = (prevList) =>
          prevList.map((p) =>
            isMatch(p)
              ? { ...p, investmentScore: updatedScore }
              : p
          );

        if (editingScoreItem.itemType === 'project') {
          setProjects(updateItemInList);
        } else {
          setProperties(updateItemInList);
        }

        if (selectedItem && isMatch(selectedItem)) {
          setSelectedItem((prev) => ({
            ...prev,
            investmentScore: updatedScore,
          }));
        }

        setShowScoreModal(false);
        setEditingScoreItem(null);
      } else {
        showToast(res.data?.message || 'Failed to update investment score.', 'error');
      }
    } catch (err) {
      console.error('Error updating investment score:', err);
      showToast(err?.response?.data?.message || 'Failed to update investment score on server.', 'error');
    } finally {
      setIsSavingScore(false);
    }
  };

  // Update Expected Possession Date
  const handleSavePossessionDate = async () => {
    if (!selectedItem) return;
    setIsSavingPossession(true);
    let dateToSave = newPossessionDate.trim();
    const yyyyMm = dateToSave.match(/^(\d{4})-(\d{1,2})$/);
    if (yyyyMm) {
      const d = new Date(parseInt(yyyyMm[1], 10), parseInt(yyyyMm[2], 10) - 1, 1);
      if (!isNaN(d.getTime())) dateToSave = d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    }

    try {
      const endpoint = selectedItem.itemType === 'project'
        ? `/admin/projects/${selectedItem._id}`
        : `/admin/properties/${selectedItem._id}`;

      const res = await API.put(endpoint, {
        possessionDate: dateToSave,
      });

      if (res.data?.status === 'success') {
        showToast(`Possession date updated: ${dateToSave || 'Not specified'}`, 'success');

        const isMatch = (item) =>
          String(item._id) === String(selectedItem._id) ||
          String(item.id) === String(selectedItem.id);

        const updateItemInList = (prevList) =>
          prevList.map((p) =>
            isMatch(p)
              ? { ...p, possessionDate: dateToSave }
              : p
          );

        if (selectedItem.itemType === 'project') {
          setProjects(updateItemInList);
        } else {
          setProperties(updateItemInList);
        }

        setSelectedItem((prev) => ({
          ...prev,
          possessionDate: dateToSave,
        }));

        setIsEditingPossession(false);
      } else {
        showToast(res.data?.message || 'Failed to update possession date.', 'error');
      }
    } catch (err) {
      console.error('Error updating possession date:', err);
      showToast(err?.response?.data?.message || 'Failed to update possession date on server.', 'error');
    } finally {
      setIsSavingPossession(false);
    }
  };

  const getInitialVerificationDocs = (item) =>
    item?.itemType === 'project'
      ? {
          masterPlan: item.projectDocuments?.masterPlanUrl || '',
          floorPlan: item.projectDocuments?.floorPlanUrl || '',
          brochure: item.projectDocuments?.brochureUrl || '',
        }
      : { ...(item?.propertyDocuments || {}) };

  const getEditableDocConfigs = (isProject) =>
    isProject
      ? [
          { key: 'masterPlan', label: 'Project Master Plan', accept: 'image/*,.pdf' },
          { key: 'floorPlan', label: 'Typical Floor Plan', accept: 'image/*,.pdf' },
          { key: 'brochure', label: 'Project E-Brochure (PDF)', accept: '.pdf,image/*' },
        ]
      : [
          { key: 'titleDeed', fallbackKey: 'saleDeed', label: 'Title Deed / Sale Deed', accept: 'image/*,.pdf' },
          { key: 'occupancyCertificate', label: 'Occupancy Certificate (OC)', accept: 'image/*,.pdf' },
          { key: 'completionCertificate', label: 'Completion Certificate (CC)', accept: 'image/*,.pdf' },
          { key: 'khataExtract', label: 'Khata / Mutation Extract', accept: 'image/*,.pdf' },
          { key: 'electricityBill', label: 'Utility / Electricity Bill', accept: 'image/*,.pdf' },
          { key: 'taxReceipt', label: 'Property Tax Receipt', accept: 'image/*,.pdf' },
          { key: 'otherDoc', label: 'Other Supporting Document', accept: 'image/*,.pdf' },
        ];

  const submitListingUpdate = async (endpoint, payload, docFilesMap, isProject) => {
    const hasDocFiles = Object.values(docFilesMap || {}).some(Boolean);
    if (!hasDocFiles) {
      return API.put(endpoint, payload);
    }
    const formData = new FormData();
    Object.entries(payload).forEach(([k, v]) => {
      if (v === undefined) return;
      if (typeof v === 'object' && v !== null) {
        formData.append(k, JSON.stringify(v));
      } else {
        formData.append(k, String(v));
      }
    });
    Object.entries(docFilesMap).forEach(([docKey, fileObj]) => {
      if (!fileObj) return;
      formData.append(isProject ? docKey : `doc_${docKey}`, fileObj);
    });
    return API.put(endpoint, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  };

  const renderEditableVerificationDocs = (formState, setFormState, isProject) => (
    <div className="p-3.5 rounded-xl bg-[var(--bg-muted)]/30 border border-[var(--border)] space-y-2.5">
      <span className="text-xs font-bold text-[var(--text-primary)] block">
        {isProject
          ? 'Project Plans & Brochure (Upload / Replace)'
          : 'Verification Documents (Upload / Replace)'}
      </span>

      {getEditableDocConfigs(isProject).map((docCfg) => {
        const selectedFile = formState?.docFiles?.[docCfg.key];
        const existingUrl =
          formState?.propertyDocuments?.[docCfg.key] ||
          (docCfg.fallbackKey ? formState?.propertyDocuments?.[docCfg.fallbackKey] : '') ||
          '';
        const hasDoc = Boolean(selectedFile || existingUrl);

        return (
          <div
            key={docCfg.key}
            className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] flex items-center justify-between gap-2.5"
          >
            <div className="min-w-0 flex-1">
              <span className="text-xs font-semibold text-[var(--text-primary)] block truncate">
                {docCfg.label}
              </span>
              <span className={`text-[10.5px] block truncate ${hasDoc ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-[var(--text-muted)]'}`}>
                {selectedFile
                  ? `${selectedFile.name} • Ready to upload`
                  : existingUrl
                  ? 'Uploaded on file • Keep or Replace'
                  : 'Not uploaded'}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {existingUrl && !selectedFile && (
                <a
                  href={existingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-2 py-1 rounded-lg bg-brand/10 hover:bg-brand/20 text-brand text-[11px] font-semibold flex items-center gap-1"
                >
                  <Eye size={11} />
                  <span>View</span>
                </a>
              )}
              <label className="px-2.5 py-1 rounded-lg bg-[var(--bg-muted)] hover:bg-brand hover:text-white text-[var(--text-primary)] text-[11px] font-semibold cursor-pointer transition-colors">
                {hasDoc ? 'Replace' : 'Upload'}
                <input
                  type="file"
                  accept={docCfg.accept}
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setFormState((prev) => ({
                        ...prev,
                        docFiles: { ...(prev?.docFiles || {}), [docCfg.key]: f },
                      }));
                    }
                    e.target.value = '';
                  }}
                />
              </label>
              {hasDoc && (
                <button
                  type="button"
                  onClick={() =>
                    setFormState((prev) => {
                      const nextFiles = { ...(prev?.docFiles || {}) };
                      delete nextFiles[docCfg.key];
                      const nextDocs = { ...(prev?.propertyDocuments || {}), [docCfg.key]: '' };
                      if (docCfg.fallbackKey) nextDocs[docCfg.fallbackKey] = '';
                      return { ...prev, docFiles: nextFiles, propertyDocuments: nextDocs };
                    })
                  }
                  className="px-2 py-1 rounded-lg text-[11px] font-semibold text-rose-600 hover:bg-rose-500/10 cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );

  const isDeveloperOrBhkListing = (item) =>
    item?.itemType === 'project' ||
    String(item?.listingAs || '').toLowerCase().includes('developer') ||
    String(item?.listingAs || '').toLowerCase().includes('builder') ||
    (Array.isArray(item?.bhkConfigurations) && item.bhkConfigurations.length > 0);

  const getInitialBhkConfigs = (item) =>
    Array.isArray(item?.bhkConfigurations) && item.bhkConfigurations.length > 0
      ? item.bhkConfigurations.map((b) => ({
          bhkType: String(b.bhkType || b.bhk || '').trim(),
          carpetArea: b.carpetArea !== undefined && b.carpetArea !== null ? String(b.carpetArea) : '',
          minPrice: b.minPrice !== undefined && b.minPrice !== null ? String(b.minPrice) : (b.price !== undefined && b.price !== null ? String(b.price) : ''),
          maxPrice: b.maxPrice !== undefined && b.maxPrice !== null ? String(b.maxPrice) : '',
          priceRangeText: b.priceRangeText || '',
          availableUnits: b.availableUnits !== undefined && b.availableUnits !== null ? String(b.availableUnits) : '',
          planImage: b.planImage || b.floorPlanUrl || b.floorPlan || '',
        }))
      : [{ bhkType: '2 BHK', carpetArea: '', minPrice: '', maxPrice: '', priceRangeText: '', availableUnits: '', planImage: '' }];

  const serializeProjectBhks = (configs) =>
    (Array.isArray(configs) ? configs : [])
      .filter((b) => String(b?.bhkType || '').trim())
      .map((b) => ({
        bhk: String(b.bhkType).trim(),
        bhkType: String(b.bhkType).trim(),
        carpetArea: b.carpetArea !== '' && b.carpetArea !== undefined ? Number(b.carpetArea) : undefined,
        price: Number(b.minPrice) || 0,
        minPrice: Number(b.minPrice) || 0,
        maxPrice: Number(b.maxPrice) || Number(b.minPrice) || 0,
        priceRangeText: String(b.priceRangeText || '').trim(),
        availableUnits: Number(b.availableUnits) || 0,
        ...(b.planImage ? { planImage: b.planImage, floorPlan: b.planImage, floorPlanUrl: b.planImage } : {}),
      }));

  const renderProjectBhkEditor = (formState, setFormState) => {
    const configs = Array.isArray(formState?.bhkConfigurations) ? formState.bhkConfigurations : [];
    return (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-[var(--text-primary)]">
            Multiple BHK Configurations & Pricing
          </span>
          <button
            type="button"
            onClick={() =>
              setFormState((prev) => ({
                ...prev,
                bhkConfigurations: [
                  ...(prev?.bhkConfigurations || []),
                  { bhkType: '3 BHK', carpetArea: '', minPrice: '', maxPrice: '', priceRangeText: '', availableUnits: '', planImage: '' },
                ],
              }))
            }
            className="text-[11px] font-bold text-brand hover:underline flex items-center gap-1 cursor-pointer"
          >
            <Plus size={12} /> Add BHK Option
          </button>
        </div>

        <div className="space-y-2">
          {configs.map((bhk, idx) => (
            <div
              key={`pv-bhk-${idx}`}
              className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] grid grid-cols-2 sm:grid-cols-12 gap-2 items-center"
            >
              <input
                type="text"
                value={bhk.bhkType}
                onChange={(e) => {
                  const val = e.target.value;
                  setFormState((prev) => ({
                    ...prev,
                    bhkConfigurations: prev.bhkConfigurations.map((r, i) => (i === idx ? { ...r, bhkType: val } : r)),
                  }));
                }}
                placeholder="2 BHK"
                className="sm:col-span-2 h-7 px-2 rounded-lg bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs font-semibold"
              />
              <input
                type="number"
                min="0"
                value={bhk.carpetArea}
                onChange={(e) => {
                  const val = e.target.value;
                  setFormState((prev) => ({
                    ...prev,
                    bhkConfigurations: prev.bhkConfigurations.map((r, i) => (i === idx ? { ...r, carpetArea: val } : r)),
                  }));
                }}
                placeholder="Sq.ft"
                className="sm:col-span-2 h-7 px-2 rounded-lg bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs"
              />
              <input
                type="number"
                min="0"
                value={bhk.minPrice}
                onChange={(e) => {
                  const val = e.target.value;
                  setFormState((prev) => ({
                    ...prev,
                    ...(idx === 0 ? { price: val } : {}),
                    bhkConfigurations: prev.bhkConfigurations.map((r, i) => (i === idx ? { ...r, minPrice: val } : r)),
                  }));
                }}
                placeholder="Min Price ₹"
                className="sm:col-span-3 h-7 px-2 rounded-lg bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs font-mono"
              />
              <input
                type="number"
                min="0"
                value={bhk.maxPrice}
                onChange={(e) => {
                  const val = e.target.value;
                  setFormState((prev) => ({
                    ...prev,
                    bhkConfigurations: prev.bhkConfigurations.map((r, i) => (i === idx ? { ...r, maxPrice: val } : r)),
                  }));
                }}
                placeholder="Max Price ₹"
                className="sm:col-span-3 h-7 px-2 rounded-lg bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs font-mono"
              />
              <input
                type="number"
                min="0"
                value={bhk.availableUnits}
                onChange={(e) => {
                  const val = e.target.value;
                  setFormState((prev) => ({
                    ...prev,
                    bhkConfigurations: prev.bhkConfigurations.map((r, i) => (i === idx ? { ...r, availableUnits: val } : r)),
                  }));
                }}
                placeholder="Units"
                className="sm:col-span-1 h-7 px-2 rounded-lg bg-[var(--bg-muted)]/60 border border-[var(--border)] text-xs"
              />
              <div className="sm:col-span-1 flex justify-end">
                {configs.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setFormState((prev) => ({
                        ...prev,
                        bhkConfigurations: prev.bhkConfigurations.filter((_, i) => i !== idx),
                      }))
                    }
                    className="p-1 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                    title="Remove BHK"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1">
          <div>
            <label className="text-[10px] text-[var(--text-muted)] block mb-1">Floors</label>
            <input
              type="text"
              value={formState?.floors || ''}
              onChange={(e) => setFormState((prev) => ({ ...prev, floors: e.target.value }))}
              placeholder="e.g. G + 14"
              className="w-full h-7 px-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs"
            />
          </div>
          <div>
            <label className="text-[10px] text-[var(--text-muted)] block mb-1">Towers</label>
            <input
              type="number"
              min="1"
              value={formState?.towers || ''}
              onChange={(e) => setFormState((prev) => ({ ...prev, towers: e.target.value }))}
              placeholder="1"
              className="w-full h-7 px-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs"
            />
          </div>
          <div>
            <label className="text-[10px] text-[var(--text-muted)] block mb-1">Total Units</label>
            <input
              type="number"
              min="0"
              value={formState?.totalUnits || ''}
              onChange={(e) => setFormState((prev) => ({ ...prev, totalUnits: e.target.value }))}
              placeholder="0"
              className="w-full h-7 px-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs"
            />
          </div>
        </div>
      </div>
    );
  };

  // ── ✏️ Edit Approval Listing Handlers ──
  const openEditModal = (item) => {
    if (!item) return;
    setEditTargetItem(item);
    setActiveEditTab('basic');
    setEditFormData({
      title: item.rawTitle || item.title || '',
      category: item.rawCategory || item.category || 'Residential',
      listingFor: item.rawListingFor || item.listingFor || 'Sale',
      propertyType: item.rawPropertyType || item.propertyType || 'Apartment',
      price: item.rawPrice !== undefined && item.rawPrice !== null ? item.rawPrice : (item.priceVal || 0),
      securityDeposit: item.rawSecurityDeposit || 0,
      maintenanceCharges: item.rawMaintenanceCharges || 0,
      locality: item.rawLocality || item.locality || '',
      city: item.rawCity || item.city || '',
      fullAddress: item.rawFullAddress || item.fullAddress || '',
      pincode: item.rawPincode || item.pincode || '',
      bedrooms: item.rawBedrooms || (item.bhk ? String(item.bhk).replace(/[^0-9]/g, '') : '') || '',
      bathrooms: item.rawBathrooms || (item.bathrooms ? String(item.bathrooms).replace(/[^0-9]/g, '') : '') || '',
      carpetArea: item.rawCarpetArea || (item.carpetArea ? String(item.carpetArea).replace(/[^0-9.]/g, '') : '') || '',
      builtUpArea: item.rawBuiltUpArea || (item.area ? String(item.area).replace(/[^0-9.]/g, '') : '') || '',
      floorNo: item.rawFloorNo || '',
      totalFloors: item.rawTotalFloors || '',
      furnishing: item.rawFurnishing || item.furnishing || 'Unfurnished',
      facingDirection: item.rawFacingDirection || (item.facing ? String(item.facing).replace(' Facing', '') : '') || '',
      parking: item.rawParking || item.parking || '',
      availableFrom: item.rawAvailableFrom || '',
      possessionDate: item.rawPossessionDate || item.possessionDate || '',
      reraNumber: item.rawReraNumber || item.reraNumber || '',
      ocReceived: item.rawOcReceived ?? item.ocReceived ?? false,
      ccReceived: item.rawCcReceived ?? item.ccReceived ?? false,
      keyHandover: item.rawKeyHandover ?? item.keyHandover ?? false,
      description: item.rawDescription || item.description || '',
      adminNote: item.rawAdminNote || item.adminNote || '',
      amenities: Array.isArray(item.rawAmenities)
        ? item.rawAmenities.join(', ')
        : Array.isArray(item.amenities)
        ? item.amenities.join(', ')
        : '',
      ownerName: item.rawOwnerName || item.ownerName || '',
      ownerPhone: item.rawOwnerPhone && item.rawOwnerPhone !== 'N/A' ? item.rawOwnerPhone : (item.ownerPhone !== 'N/A' ? item.ownerPhone : ''),
      ownerEmail: item.rawOwnerEmail && item.rawOwnerEmail !== 'N/A' ? item.rawOwnerEmail : (item.ownerEmail !== 'N/A' ? item.ownerEmail : ''),
      listingAs: item.rawListingAs || item.listingAs || item.ownerRole || 'Owner',
      totalUnits: item.rawTotalUnits || '',
      floors: item.rawFloors || item.rawTotalFloors || '',
      towers: item.rawTowers || '',
      bhkConfigurations: getInitialBhkConfigs(item),
      propertyDocuments: getInitialVerificationDocs(item),
      docFiles: {},
    });
    setShowEditModal(true);
  };

  const handleSaveListingEdit = async (e) => {
    if (e) e.preventDefault();
    if (!editTargetItem) return;
    setIsSavingListing(true);

    try {
      const isProject = editTargetItem.itemType === 'project';
      const endpoint = isProject
        ? `/admin/projects/${editTargetItem._id}`
        : `/admin/properties/${editTargetItem._id}`;

      const payload = isProject
        ? {
            projectName: editFormData.title,
            title: editFormData.title,
            projectType: editFormData.category,
            price: Number(editFormData.price) || 0,
            city: editFormData.city,
            locality: editFormData.locality,
            fullAddress: editFormData.fullAddress,
            pincode: editFormData.pincode,
            possessionDate: editFormData.possessionDate,
            reraProjectNumber: editFormData.reraNumber,
            reraNumber: editFormData.reraNumber,
            ocReceived: Boolean(editFormData.ocReceived),
            ccReceived: Boolean(editFormData.ccReceived),
            description: editFormData.description,
            adminNote: editFormData.adminNote,
            amenities: editFormData.amenities
              ? editFormData.amenities.split(',').map((s) => s.trim()).filter(Boolean)
              : [],
            developerName: editFormData.ownerName,
            developerPhone: editFormData.ownerPhone,
            developerEmail: editFormData.ownerEmail,
            totalUnits: editFormData.totalUnits ? Number(editFormData.totalUnits) : undefined,
            floors: editFormData.floors,
            towers: editFormData.towers ? Number(editFormData.towers) : undefined,
            bhkConfigurations: serializeProjectBhks(editFormData.bhkConfigurations),
            masterPlanUrl: editFormData.propertyDocuments?.masterPlan || '',
            floorPlanUrl: editFormData.propertyDocuments?.floorPlan || '',
            brochureUrl: editFormData.propertyDocuments?.brochure || '',
          }
        : {
            title: editFormData.title,
            category: editFormData.category,
            listingFor: editFormData.listingFor,
            propertyType: editFormData.propertyType,
            price: Number(editFormData.price) || 0,
            securityDeposit: Number(editFormData.securityDeposit) || 0,
            maintenanceCharges: Number(editFormData.maintenanceCharges) || 0,
            city: editFormData.city,
            locality: editFormData.locality,
            fullAddress: editFormData.fullAddress,
            pincode: editFormData.pincode,
            bedrooms: editFormData.bedrooms,
            bathrooms: editFormData.bathrooms,
            carpetArea: editFormData.carpetArea !== '' ? Number(editFormData.carpetArea) : undefined,
            builtUpArea: editFormData.builtUpArea !== '' ? Number(editFormData.builtUpArea) : undefined,
            floorNo: editFormData.floorNo,
            totalFloors: editFormData.totalFloors,
            furnishing: editFormData.furnishing,
            facingDirection: editFormData.facingDirection,
            parking: editFormData.parking,
            availableFrom: editFormData.availableFrom,
            possessionDate: editFormData.possessionDate,
            reraNumber: editFormData.reraNumber,
            ocReceived: Boolean(editFormData.ocReceived),
            ccReceived: Boolean(editFormData.ccReceived),
            keyHandover: Boolean(editFormData.keyHandover),
            description: editFormData.description,
            adminNote: editFormData.adminNote,
            amenities: editFormData.amenities
              ? editFormData.amenities.split(',').map((s) => s.trim()).filter(Boolean)
              : [],
            ownerName: editFormData.ownerName,
            ownerPhone: editFormData.ownerPhone,
            ownerEmail: editFormData.ownerEmail,
            listingAs: editFormData.listingAs,
            ...(isDeveloperOrBhkListing(editTargetItem)
              ? {
                  totalFloors: editFormData.floors || editFormData.totalFloors,
                  totalUnits: editFormData.totalUnits !== '' ? Number(editFormData.totalUnits) : undefined,
                  towers: editFormData.towers !== '' ? Number(editFormData.towers) : undefined,
                  bhkConfigurations: serializeProjectBhks(editFormData.bhkConfigurations),
                }
              : {}),
            propertyDocuments: editFormData.propertyDocuments || {},
          };

      const res = await submitListingUpdate(endpoint, payload, editFormData.docFiles, isProject);

      if (res.data?.status === 'success') {
        showToast('Listing information updated successfully!', 'success');
        setShowEditModal(false);

        // Fetch fresh data from backend
        await fetchData(true);

        // If drawer is viewing this item, refresh its UI representation
        if (selectedItem && (String(selectedItem._id) === String(editTargetItem._id) || String(selectedItem.id) === String(editTargetItem.id))) {
          const updatedRaw = res.data.data?.property || res.data.data?.project;
          if (updatedRaw) {
            const mapped = isProject ? mapProjectToUi(updatedRaw) : mapPropertyToUi(updatedRaw);
            setSelectedItem(mapped);
          }
        }

        window.dispatchEvent(new CustomEvent('admin-data-sync'));
      } else {
        showToast(res.data?.message || 'Failed to update listing.', 'error');
      }
    } catch (err) {
      console.error('Error updating listing info:', err);
      showToast(err?.response?.data?.message || 'Error updating listing info on server.', 'error');
    } finally {
      setIsSavingListing(false);
    }
  };

  const initializeDrawerForm = (item) => {
    if (!item) return;
    const itemGallery = Array.isArray(item.gallery) ? [...item.gallery] : [];
    const itemImages = Array.isArray(item.images)
      ? [...item.images]
      : itemGallery.filter((m) => m.type !== 'video' && m.type !== 'pdf').map((m) => m.url);
    const itemVideos = Array.isArray(item.videos)
      ? [...item.videos]
      : itemGallery.filter((m) => m.type === 'video').map((m) => m.url);

    setDrawerEditForm({
      title: item.rawTitle || item.title || '',
      category: item.rawCategory || item.category || 'Residential',
      listingFor: item.rawListingFor || item.listingFor || 'Sale',
      propertyType: item.rawPropertyType || item.propertyType || 'Apartment',
      price: item.rawPrice !== undefined && item.rawPrice !== null ? item.rawPrice : (item.priceVal || 0),
      securityDeposit: item.rawSecurityDeposit || 0,
      maintenanceCharges: item.rawMaintenanceCharges || 0,
      locality: item.rawLocality || item.locality || '',
      city: item.rawCity || item.city || '',
      fullAddress: item.rawFullAddress || item.fullAddress || '',
      pincode: item.rawPincode || item.pincode || '',
      bedrooms: item.rawBedrooms || (item.bhk ? String(item.bhk).replace(/[^0-9]/g, '') : '') || '',
      bathrooms: item.rawBathrooms || (item.bathrooms ? String(item.bathrooms).replace(/[^0-9]/g, '') : '') || '',
      carpetArea: item.rawCarpetArea || (item.carpetArea ? String(item.carpetArea).replace(/[^0-9.]/g, '') : '') || '',
      builtUpArea: item.rawBuiltUpArea || (item.area ? String(item.area).replace(/[^0-9.]/g, '') : '') || '',
      floorNo: item.rawFloorNo || '',
      totalFloors: item.rawTotalFloors || '',
      furnishing: item.rawFurnishing || item.furnishing || 'Unfurnished',
      facingDirection: item.rawFacingDirection || (item.facing ? String(item.facing).replace(' Facing', '') : '') || '',
      parking: item.rawParking || item.parking || '',
      availableFrom: item.rawAvailableFrom || '',
      possessionDate: item.rawPossessionDate || item.possessionDate || '',
      reraNumber: item.rawReraNumber || item.reraNumber || '',
      ocReceived: item.rawOcReceived ?? item.ocReceived ?? false,
      ccReceived: item.rawCcReceived ?? item.ccReceived ?? false,
      keyHandover: item.rawKeyHandover ?? item.keyHandover ?? false,
      description: item.rawDescription || item.description || '',
      adminNote: item.rawAdminNote || item.adminNote || '',
      amenities: Array.isArray(item.rawAmenities)
        ? item.rawAmenities.join(', ')
        : Array.isArray(item.amenities)
        ? item.amenities.join(', ')
        : '',
      ownerName: item.rawOwnerName || item.ownerName || '',
      ownerPhone: item.rawOwnerPhone && item.rawOwnerPhone !== 'N/A' ? item.rawOwnerPhone : (item.ownerPhone !== 'N/A' ? item.ownerPhone : ''),
      ownerEmail: item.rawOwnerEmail && item.rawOwnerEmail !== 'N/A' ? item.rawOwnerEmail : (item.ownerEmail !== 'N/A' ? item.ownerEmail : ''),
      listingAs: item.rawListingAs || item.listingAs || item.ownerRole || 'Owner',
      totalUnits: item.rawTotalUnits || '',
      floors: item.rawFloors || item.rawTotalFloors || '',
      towers: item.rawTowers || '',
      bhkConfigurations: getInitialBhkConfigs(item),
      gallery: itemGallery,
      images: itemImages,
      videos: itemVideos,
      propertyDocuments: getInitialVerificationDocs(item),
      docFiles: {},
    });
  };

  const handleFileUpload = async (files, isDrawer = true) => {
    if (!files || files.length === 0) return;
    setIsUploadingMedia(true);
    try {
      const formData = new FormData();
      Array.from(files).forEach((file) => {
        formData.append('files', file);
      });

      const res = await API.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const rawUrls =
        res.data?.data?.urls ||
        res.data?.urls ||
        res.data?.data?.files?.map((f) => f.url || f.fileUrl) ||
        [];
      if (rawUrls.length === 0 && res.data?.data?.fileUrl) {
        rawUrls.push(res.data.data.fileUrl);
      }
      if (rawUrls.length === 0 && res.data?.data?.url) {
        rawUrls.push(res.data.data.url);
      }

      if (rawUrls.length > 0) {
        const newMediaItems = rawUrls.map((url) => ({
          url,
          type: isVideoUrl(url) ? 'video' : 'image',
        }));

        const updater = (prev) => {
          if (!prev) return prev;
          const currentImages = Array.isArray(prev.images) ? [...prev.images] : [];
          const currentVideos = Array.isArray(prev.videos) ? [...prev.videos] : [];
          const currentGallery = Array.isArray(prev.gallery) ? [...prev.gallery] : [];

          newMediaItems.forEach((m) => {
            currentGallery.push(m);
            if (m.type === 'video') currentVideos.push(m.url);
            else currentImages.push(m.url);
          });

          return {
            ...prev,
            images: currentImages,
            videos: currentVideos,
            gallery: currentGallery,
          };
        };

        if (isDrawer) {
          setDrawerEditForm(updater);
        }
        setEditFormData(updater);

        showToast(`${rawUrls.length} file(s) uploaded successfully! Click "Save All Changes" to commit.`, 'success');
      } else {
        showToast('Upload finished, but no URLs returned.', 'info');
      }
    } catch (err) {
      console.error('File upload error:', err);
      showToast(err?.response?.data?.message || 'Failed to upload media files.', 'error');
    } finally {
      setIsUploadingMedia(false);
      if (galleryFileInputRef.current) galleryFileInputRef.current.value = '';
    }
  };

  const handleAddMediaUrl = (inputUrl, isDrawer = true) => {
    if (!inputUrl || !inputUrl.trim()) return;
    const url = inputUrl.trim();
    const type = isVideoUrl(url) ? 'video' : 'image';

    const updater = (prev) => {
      if (!prev) return prev;
      const currentImages = Array.isArray(prev.images) ? [...prev.images] : [];
      const currentVideos = Array.isArray(prev.videos) ? [...prev.videos] : [];
      const currentGallery = Array.isArray(prev.gallery) ? [...prev.gallery] : [];

      currentGallery.push({ url, type });
      if (type === 'video') currentVideos.push(url);
      else currentImages.push(url);

      return {
        ...prev,
        images: currentImages,
        videos: currentVideos,
        gallery: currentGallery,
      };
    };

    if (isDrawer) setDrawerEditForm(updater);
    setEditFormData(updater);
    setMediaUrlInput('');
    showToast('Media item added! Click "Save All Changes" to commit.', 'success');
  };

  const handleDeleteMediaItem = (indexToDelete, isDrawer = true) => {
    const updater = (prev) => {
      if (!prev) return prev;
      const currentGallery = Array.isArray(prev.gallery) ? [...prev.gallery] : [];
      if (indexToDelete < 0 || indexToDelete >= currentGallery.length) return prev;

      currentGallery.splice(indexToDelete, 1);
      const currentImages = currentGallery.filter((m) => m.type !== 'video' && m.type !== 'pdf').map((m) => m.url);
      const currentVideos = currentGallery.filter((m) => m.type === 'video').map((m) => m.url);

      return {
        ...prev,
        gallery: currentGallery,
        images: currentImages,
        videos: currentVideos,
      };
    };

    if (isDrawer) setDrawerEditForm(updater);
    setEditFormData(updater);
    showToast('Media item removed. Click "Save All Changes" to apply.', 'info');
  };

  const handleSetPrimaryMedia = (indexToPrimary, isDrawer = true) => {
    const updater = (prev) => {
      if (!prev) return prev;
      const currentGallery = Array.isArray(prev.gallery) ? [...prev.gallery] : [];
      if (indexToPrimary <= 0 || indexToPrimary >= currentGallery.length) return prev;

      const [selected] = currentGallery.splice(indexToPrimary, 1);
      currentGallery.unshift(selected);

      const currentImages = currentGallery.filter((m) => m.type !== 'video' && m.type !== 'pdf').map((m) => m.url);
      const currentVideos = currentGallery.filter((m) => m.type === 'video').map((m) => m.url);

      return {
        ...prev,
        gallery: currentGallery,
        images: currentImages,
        videos: currentVideos,
      };
    };

    if (isDrawer) setDrawerEditForm(updater);
    setEditFormData(updater);
    showToast('Primary photo updated! Click "Save All Changes" to commit.', 'success');
  };

  const handleSaveDrawerEdit = async () => {
    if (!selectedItem || !drawerEditForm) return;
    setIsSavingListing(true);

    try {
      const isProject = selectedItem.itemType === 'project';
      const endpoint = isProject
        ? `/admin/projects/${selectedItem._id}`
        : `/admin/properties/${selectedItem._id}`;

      const payload = isProject
        ? {
            projectName: drawerEditForm.title,
            title: drawerEditForm.title,
            projectType: drawerEditForm.category,
            price: Number(drawerEditForm.price) || 0,
            city: drawerEditForm.city,
            locality: drawerEditForm.locality,
            fullAddress: drawerEditForm.fullAddress,
            pincode: drawerEditForm.pincode,
            possessionDate: drawerEditForm.possessionDate,
            reraProjectNumber: drawerEditForm.reraNumber,
            reraNumber: drawerEditForm.reraNumber,
            ocReceived: Boolean(drawerEditForm.ocReceived),
            ccReceived: Boolean(drawerEditForm.ccReceived),
            description: drawerEditForm.description,
            adminNote: drawerEditForm.adminNote,
            amenities: drawerEditForm.amenities
              ? (Array.isArray(drawerEditForm.amenities)
                  ? drawerEditForm.amenities
                  : drawerEditForm.amenities.split(',').map((s) => s.trim()).filter(Boolean))
              : [],
            developerName: drawerEditForm.ownerName,
            developerPhone: drawerEditForm.ownerPhone,
            developerEmail: drawerEditForm.ownerEmail,
            totalUnits: drawerEditForm.totalUnits ? Number(drawerEditForm.totalUnits) : undefined,
            floors: drawerEditForm.floors,
            towers: drawerEditForm.towers ? Number(drawerEditForm.towers) : undefined,
            bhkConfigurations: serializeProjectBhks(drawerEditForm.bhkConfigurations),
            projectPhotos: drawerEditForm.images || [],
            projectVideos: drawerEditForm.videos || [],
            images: drawerEditForm.images || [],
            videos: drawerEditForm.videos || [],
            masterPlanUrl: drawerEditForm.propertyDocuments?.masterPlan || '',
            floorPlanUrl: drawerEditForm.propertyDocuments?.floorPlan || '',
            brochureUrl: drawerEditForm.propertyDocuments?.brochure || '',
          }
        : {
            title: drawerEditForm.title,
            category: drawerEditForm.category,
            listingFor: drawerEditForm.listingFor,
            propertyType: drawerEditForm.propertyType,
            price: Number(drawerEditForm.price) || 0,
            securityDeposit: Number(drawerEditForm.securityDeposit) || 0,
            maintenanceCharges: Number(drawerEditForm.maintenanceCharges) || 0,
            city: drawerEditForm.city,
            locality: drawerEditForm.locality,
            fullAddress: drawerEditForm.fullAddress,
            pincode: drawerEditForm.pincode,
            bedrooms: drawerEditForm.bedrooms,
            bathrooms: drawerEditForm.bathrooms,
            carpetArea: drawerEditForm.carpetArea !== '' ? Number(drawerEditForm.carpetArea) : undefined,
            builtUpArea: drawerEditForm.builtUpArea !== '' ? Number(drawerEditForm.builtUpArea) : undefined,
            floorNo: drawerEditForm.floorNo,
            totalFloors: drawerEditForm.totalFloors,
            furnishing: drawerEditForm.furnishing,
            facingDirection: drawerEditForm.facingDirection,
            parking: drawerEditForm.parking,
            availableFrom: drawerEditForm.availableFrom,
            possessionDate: drawerEditForm.possessionDate,
            reraNumber: drawerEditForm.reraNumber,
            ocReceived: Boolean(drawerEditForm.ocReceived),
            ccReceived: Boolean(drawerEditForm.ccReceived),
            keyHandover: Boolean(drawerEditForm.keyHandover),
            description: drawerEditForm.description,
            adminNote: drawerEditForm.adminNote,
            amenities: drawerEditForm.amenities
              ? (Array.isArray(drawerEditForm.amenities)
                  ? drawerEditForm.amenities
                  : drawerEditForm.amenities.split(',').map((s) => s.trim()).filter(Boolean))
              : [],
            ownerName: drawerEditForm.ownerName,
            ownerPhone: drawerEditForm.ownerPhone,
            ownerEmail: drawerEditForm.ownerEmail,
            listingAs: drawerEditForm.listingAs,
            ...(isDeveloperOrBhkListing(selectedItem)
              ? {
                  totalFloors: drawerEditForm.floors || drawerEditForm.totalFloors,
                  totalUnits: drawerEditForm.totalUnits !== '' ? Number(drawerEditForm.totalUnits) : undefined,
                  towers: drawerEditForm.towers !== '' ? Number(drawerEditForm.towers) : undefined,
                  bhkConfigurations: serializeProjectBhks(drawerEditForm.bhkConfigurations),
                }
              : {}),
            images: drawerEditForm.images || [],
            videos: drawerEditForm.videos || [],
            propertyDocuments: drawerEditForm.propertyDocuments || {},
          };

      const res = await submitListingUpdate(endpoint, payload, drawerEditForm.docFiles, isProject);

      if (res.data?.status === 'success') {
        showToast('All listing details & media updated successfully!', 'success');
        setIsDrawerEditing(false);

        await fetchData(true);

        const updatedRaw = res.data.data?.property || res.data.data?.project;
        if (updatedRaw) {
          const mapped = isProject ? mapProjectToUi(updatedRaw) : mapPropertyToUi(updatedRaw);
          setSelectedItem(mapped);
          initializeDrawerForm(mapped);
        }

        window.dispatchEvent(new CustomEvent('admin-data-sync'));
      } else {
        showToast(res.data?.message || 'Failed to update listing.', 'error');
      }
    } catch (err) {
      console.error('Error saving listing in drawer:', err);
      showToast(err?.response?.data?.message || 'Error updating listing on server.', 'error');
    } finally {
      setIsSavingListing(false);
    }
  };

  // Permanently Delete Listing
  const handleDeleteListing = async () => {
    if (!selectedItem) return;
    setIsDeleting(true);

    try {
      const endpoint = selectedItem.itemType === 'project'
        ? `/admin/projects/${selectedItem._id}`
        : `/admin/properties/${selectedItem._id}`;

      await API.delete(endpoint);
      showToast(`Listing ${selectedItem.id} deleted successfully.`, 'success');

      if (selectedItem.itemType === 'project') {
        setProjects(prev => prev.filter(p => p._id !== selectedItem._id));
      } else {
        setProperties(prev => prev.filter(p => p._id !== selectedItem._id));
      }

      setShowDeleteModal(false);
      setIsDrawerOpen(false);
      setSelectedItem(null);
      window.dispatchEvent(new CustomEvent('admin-data-sync'));
    } catch (err) {
      console.error(err);
      showToast(err?.response?.data?.message || 'Failed to delete listing.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  // ── 🏷️ INSTANT 1-CLICK MARK AS SOLD OUT / RELIST HANDLER ───────────────────────
  const handleToggleSold = async (item, targetSold) => {
    if (!item) return;
    setIsSubmittingAction(true);

    try {
      const endpoint = item.itemType === 'project'
        ? `/admin/projects/${item._id}/toggle-sold`
        : `/admin/properties/${item._id}/toggle-sold`;

      const res = await API.patch(endpoint, {
        isSold: targetSold,
        notes: targetSold ? 'Marked as Sold Out by Admin' : 'Relisted as Available by Admin'
      });

      if (res.data?.status === 'success') {
        const msg = targetSold
          ? `Listing ${item.id} successfully marked as Sold Out!`
          : `Listing ${item.id} successfully relisted as Available!`;
        showToast(msg, 'success');

        const newStatus = targetSold ? 'Sold' : 'Approved';
        const updateItem = (prevList) =>
          prevList.map((p) =>
            p._id === item._id
              ? {
                  ...p,
                  status: newStatus,
                  isSold: targetSold,
                  saleStatus: targetSold ? 'sold' : 'available',
                  isPendingSaleConfirmation: false,
                }
              : p
          );

        if (item.itemType === 'project') setProjects(updateItem);
        else setProperties(updateItem);

        if (selectedItem?._id === item._id) {
          setSelectedItem((prev) => ({
            ...prev,
            status: newStatus,
            isSold: targetSold,
            saleStatus: targetSold ? 'sold' : 'available',
            isPendingSaleConfirmation: false,
          }));
        }

        window.dispatchEvent(new CustomEvent('admin-data-sync'));
      } else {
        showToast(res.data?.message || 'Failed to update sale status.', 'error');
      }
    } catch (err) {
      console.error('Toggle sold error:', err);
      showToast(err?.response?.data?.message || 'Failed to update sale status on server.', 'error');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  // ── 🛡️ REQUIREMENT 15: ADMIN SALE MANAGEMENT HANDLERS ───────────────────────
  // Mark property as sold (triggers 3-day confirmation notification)
  const handleMarkAsSold = async () => {
    if (!selectedItem || selectedItem.itemType !== 'property') return;
    setIsSubmittingAction(true);

    try {
      const res = await API.patch(`/admin/properties/${selectedItem._id}/mark-sold`, {
        notes: markSoldNotes || 'Marked as sold by Admin',
        triggerDays: Number(markSoldDays) || 3,
      });

      if (res.data?.status === 'success') {
        showToast(
          `Listing ${selectedItem.id} marked as sold. Sale confirmation notification triggers in ${markSoldDays} days.`,
          'success'
        );
        setShowMarkSoldModal(false);
        setMarkSoldNotes('');

        const updateItem = (prevList) =>
          prevList.map((p) =>
            p._id === selectedItem._id
              ? {
                  ...p,
                  saleStatus: 'marked_as_sold',
                  status: 'Marked as Sold',
                  isPendingSaleConfirmation: true,
                  saleConfirmationDueDate: res.data?.data?.saleConfirmationDueDate || null,
                }
              : p
          );

        setProperties(updateItem);
        setSelectedItem((prev) => ({
          ...prev,
          saleStatus: 'marked_as_sold',
          status: 'Marked as Sold',
          isPendingSaleConfirmation: true,
          saleConfirmationDueDate: res.data?.data?.saleConfirmationDueDate || null,
        }));

        window.dispatchEvent(new CustomEvent('admin-data-sync'));
      } else {
        showToast(res.data?.message || 'Failed to mark property as sold.', 'error');
      }
    } catch (err) {
      console.error('Mark as sold error:', err);
      showToast(err?.response?.data?.message || 'Failed to mark property as sold.', 'error');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  // Confirm or Reject Property Sale
  // - confirmed: true => isSold: true, isLive: false (permanently hidden from app)
  // - confirmed: false => isSold: false, isLive: true (remains active in app)
  const handleConfirmSale = async (confirmed) => {
    if (!selectedItem || selectedItem.itemType !== 'property') return;
    setIsSubmittingAction(true);

    try {
      const res = await API.patch(`/admin/properties/${selectedItem._id}/confirm-sale`, {
        confirmed,
        notes: confirmSaleNotes || (confirmed ? 'Sale officially confirmed' : 'Sale not confirmed; remaining active in app'),
      });

      if (res.data?.status === 'success') {
        setShowConfirmSaleModal(false);
        setConfirmSaleNotes('');

        if (confirmed) {
          showToast(
            `Sale confirmed! ${selectedItem.id} marked as Sold and removed from app display.`,
            'success'
          );
          const updateItem = (prevList) =>
            prevList.map((p) =>
              p._id === selectedItem._id
                ? {
                    ...p,
                    status: 'Sold',
                    isSold: true,
                    isLive: false,
                    saleStatus: 'sold',
                    isPendingSaleConfirmation: false,
                  }
                : p
            );
          setProperties(updateItem);
          setSelectedItem((prev) => ({
            ...prev,
            status: 'Sold',
            isSold: true,
            isLive: false,
            saleStatus: 'sold',
            isPendingSaleConfirmation: false,
          }));
        } else {
          showToast(
            `Sale not confirmed. ${selectedItem.id} remains active and live in the app.`,
            'info'
          );
          const updateItem = (prevList) =>
            prevList.map((p) =>
              p._id === selectedItem._id
                ? {
                    ...p,
                    status: 'Approved',
                    isSold: false,
                    isLive: true,
                    saleStatus: 'available',
                    isPendingSaleConfirmation: false,
                  }
                : p
            );
          setProperties(updateItem);
          setSelectedItem((prev) => ({
            ...prev,
            status: 'Approved',
            isSold: false,
            isLive: true,
            saleStatus: 'available',
            isPendingSaleConfirmation: false,
          }));
        }

        window.dispatchEvent(new CustomEvent('admin-data-sync'));
      } else {
        showToast(res.data?.message || 'Failed to update sale confirmation.', 'error');
      }
    } catch (err) {
      console.error('Confirm sale error:', err);
      showToast(err?.response?.data?.message || 'Failed to update sale status on server.', 'error');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  const openReviewDrawer = (item, startInEditMode = false) => {
    setSelectedItem(item);
    setActiveDrawerTab('overview');
    setIsDrawerOpen(true);
    setIsDrawerEditing(Boolean(startInEditMode));
    initializeDrawerForm(item);
  };

  const getStatusBadge = (status, size = 'xs') => {
    const isXs = size === 'xs';
    const compactClass = isXs ? 'text-[9.5px] h-[19px] px-2 font-medium tracking-tight whitespace-nowrap shadow-none' : '';
    const iconSize = isXs ? 9.5 : 11;

    switch (status) {
      case 'Pending':
        return (
          <Badge.Pending
            size={size}
            dot={false}
            pulse={false}
            icon={<Clock size={iconSize} className="shrink-0" />}
            className={compactClass}
          >
            Needs Audit
          </Badge.Pending>
        );
      case 'Approved':
        return (
          <Badge.Approved
            size={size}
            icon={<CheckCircle2 size={iconSize} className="shrink-0" />}
            className={compactClass}
          >
            Approved
          </Badge.Approved>
        );
      case 'Rejected':
        return (
          <Badge.Rejected
            size={size}
            icon={<XCircle size={iconSize} className="shrink-0" />}
            className={compactClass}
          >
            Rejected
          </Badge.Rejected>
        );
      case 'Sold':
        return (
          <Badge.Sold
            size={size}
            icon={<ShieldCheck size={iconSize} className="shrink-0" />}
            className={compactClass}
          >
            Sold
          </Badge.Sold>
        );
      case 'Marked as Sold':
        return (
          <Badge
            color="amber"
            variant="pastel"
            size={size}
            dot={false}
            pulse={false}
            icon={<Clock size={iconSize} className="shrink-0" />}
            className={compactClass}
          >
            Marked as Sold
          </Badge>
        );
      default:
        return (
          <Badge color="slate" variant="pastel" size={size} className={compactClass}>
            {status || 'Unknown'}
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-5 pb-10">
      
      {/* ── Toast Notification ── */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-4 duration-200">
          <div className={`px-4 py-3 rounded-2xl shadow-xl border text-xs font-semibold flex items-center gap-2.5 backdrop-blur-xl ${
            toast.type === 'success'
              ? 'bg-emerald-500/90 text-white border-emerald-400/40 shadow-emerald-500/20'
              : toast.type === 'error'
              ? 'bg-rose-500/90 text-white border-rose-400/40 shadow-rose-500/20'
              : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border)] shadow-xl'
          }`}>
            {toast.type === 'success' && <CheckCircle2 size={16} />}
            {toast.type === 'error' && <AlertCircle size={16} />}
            {toast.type === 'info' && <Sparkles size={16} className="text-brand" />}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* ── 01. TOP HEADER & PIPELINE SWITCH ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 border-b border-[var(--border)]/70 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[var(--text-primary)]">
              Property Approvals
            </h1>
            {counts.pending > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[11px] sm:text-xs font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                {counts.pending} Pending
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Review, verify, and moderate property & project listings submitted on GharMB
          </p>
        </div>

        {/* Pipeline Toggle (Properties vs Developer Projects Sliding Switch) */}
        <div className="flex items-center justify-between sm:justify-start gap-2 w-full sm:w-auto">
          <div className="relative inline-flex items-center p-1 bg-[var(--bg-muted)]/80 rounded-full border border-[var(--border)] text-xs font-semibold select-none shadow-inner-xs max-w-full overflow-x-auto no-scrollbar">
            {/* Sliding Pill Indicator */}
            <span
              className={`absolute top-1 bottom-1 rounded-full shadow-xs transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] pointer-events-none ${
                activePipeline === 'properties' ? 'bg-[#52c99b] dark:bg-[#1a4a38]' : 'bg-[#c4b5fd] dark:bg-[#3b1968]'
              }`}
              style={{
                left: `${pipelineIndicatorStyle.left}px`,
                width: `${pipelineIndicatorStyle.width}px`,
                opacity: pipelineIndicatorStyle.opacity
              }}
            />

            <button
              ref={(el) => { pipelineTabRefs.current['properties'] = el; }}
              type="button"
              onClick={() => { setActivePipeline('properties'); setSelectedItem(null); }}
              className={`relative z-10 px-3 sm:px-3.5 py-1.5 rounded-full transition-colors duration-200 cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap text-xs ${
                activePipeline === 'properties'
                  ? 'text-[#064e3b] dark:text-[#6ee7b7] font-bold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium'
              }`}
            >
              <Home size={13} className="shrink-0" />
              <span>Properties</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold transition-colors ${
                activePipeline === 'properties'
                  ? 'bg-[#064e3b]/15 text-[#064e3b] dark:bg-[#6ee7b7]/25 dark:text-[#6ee7b7]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border)]'
              }`}>
                {regularProperties.length}
              </span>
            </button>

            <button
              ref={(el) => { pipelineTabRefs.current['projects'] = el; }}
              type="button"
              onClick={() => { setActivePipeline('projects'); setSelectedItem(null); }}
              className={`relative z-10 px-3 sm:px-3.5 py-1.5 rounded-full transition-colors duration-200 cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap text-xs ${
                activePipeline === 'projects'
                  ? 'text-[#4c1d95] dark:text-[#ddd6fe] font-bold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] font-medium'
              }`}
            >
              <Building2 size={13} className="shrink-0" />
              <span>Developer Projects</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold transition-colors ${
                activePipeline === 'projects'
                  ? 'bg-[#4c1d95]/15 text-[#4c1d95] dark:bg-[#ddd6fe]/25 dark:text-[#ddd6fe]'
                  : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border)]'
              }`}>
                {developerProjectsList.length}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => fetchData(true)}
            disabled={isRefreshing || isLoading}
            className="p-2 border border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-xl transition-all cursor-pointer shadow-2xs disabled:opacity-50 shrink-0"
            title="Refresh listings"
          >
            <RefreshCw size={14} className={isRefreshing ? 'animate-spin text-brand' : ''} />
          </button>
        </div>
      </div>

      {/* ── 02. SLIDING STATUS TOGGLE SWITCH (Design System Pastel Palette) ── */}
      <div className="flex items-center overflow-x-auto scrollbar-none py-1 border-b border-[var(--border)]/60 -mx-1 sm:mx-0 px-1 sm:px-0">
        <div className="relative inline-flex items-center p-1 bg-[var(--bg-muted)]/80 rounded-full border border-[var(--border)] text-xs font-semibold select-none shadow-inner-xs min-w-max">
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

      {/* ── 03. TOOLBAR: SEARCH & CATEGORY PILLS ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[var(--bg-surface)] p-2.5 sm:p-3 rounded-2xl border border-[var(--border)] shadow-2xs">
        {/* Search Input */}
        <div className="relative w-full md:max-w-md">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by ID, title, locality, seller name..."
            className="w-full pl-9 pr-8 py-2 bg-[var(--bg-muted)]/60 hover:bg-[var(--bg-muted)] focus:bg-[var(--bg-surface)] border border-transparent focus:border-brand/40 text-xs font-medium rounded-xl text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition-all"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X size={12} />
            </button>
          )}
        </div>

        {/* Category & Key Handover Pills */}
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5">
          {['ALL', 'Residential', 'Commercial', 'Land'].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-[var(--text-primary)] text-[var(--bg-surface)] shadow-2xs'
                  : 'bg-[var(--bg-muted)]/70 text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {cat === 'ALL' ? 'All Types' : cat}
            </button>
          ))}
          {activePipeline === 'properties' && (
            <button
              type="button"
              onClick={() => setKeyHandoverFilter((prev) => !prev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer inline-flex items-center gap-1.5 border ${
                keyHandoverFilter
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                  : 'bg-[var(--bg-muted)]/70 text-[var(--text-muted)] border-transparent hover:text-[var(--text-primary)]'
              }`}
              title="Filter properties with Key Handover Ready"
            >
              <Key size={12} />
              <span>Key Handover</span>
            </button>
          )}
        </div>
      </div>

      {/* ── 04. LISTING QUEUE (Table or Grid View) ── */}
      {isLoading ? (
        <div className="py-20 flex flex-col items-center justify-center text-center">
          <AdminLoader text="Loading moderation inventory..." />
        </div>
      ) : error ? (
        <div className="p-8 text-center bg-rose-500/10 border border-rose-500/20 rounded-2xl">
          <AlertCircle size={28} className="mx-auto mb-2 text-rose-500" />
          <h3 className="text-sm font-bold text-rose-600 dark:text-rose-400">Connection Error</h3>
          <p className="text-xs text-[var(--text-muted)] mt-1 mb-4">{error}</p>
          <button
            type="button"
            onClick={() => fetchData()}
            className="px-4 py-2 bg-brand text-white rounded-xl text-xs font-bold cursor-pointer"
          >
            Retry Loading
          </button>
        </div>
      ) : filteredList.length === 0 ? (
        <div className="p-16 text-center bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl">
          <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-[var(--bg-muted)] flex items-center justify-center text-[var(--text-muted)]">
            <CheckCircle2 size={24} className="text-emerald-500" />
          </div>
          <h3 className="text-base font-bold text-[var(--text-primary)]">
            {statusFilter === 'Pending' ? 'All Caught Up!' : 'No Matching Listings Found'}
          </h3>
          <p className="text-xs text-[var(--text-muted)] mt-1 max-w-sm mx-auto">
            {statusFilter === 'Pending'
              ? 'There are no pending listings awaiting audit right now.'
              : 'Try clearing your search query or changing the status filter.'}
          </p>
          {(searchQuery || statusFilter !== 'All' || categoryFilter !== 'ALL' || keyHandoverFilter) && (
            <button
              type="button"
              onClick={() => { setSearchQuery(''); setStatusFilter('All'); setCategoryFilter('ALL'); setKeyHandoverFilter(false); }}
              className="mt-4 px-4 py-2 bg-brand/10 text-brand hover:bg-brand/15 rounded-xl text-xs font-bold cursor-pointer transition-colors"
            >
              Clear All Filters
            </button>
          )}
        </div>
      ) : (
        /* ── RESPONSIVE LISTING DISPLAY: MOBILE CARDS + DESKTOP DATA TABLE ── */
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
            {filteredList.map((item) => {
              return (
                <div
                  key={item._id}
                  onClick={() => openReviewDrawer(item)}
                  className="listing-mobile-record p-3.5 sm:p-4 hover:bg-[var(--bg-muted)]/40 transition-colors cursor-pointer space-y-3"
                >
                  {/* Top Bar: ID + Badges + Live Status */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                      <span className="font-mono text-[11px] font-bold text-[var(--text-secondary)] bg-[var(--bg-muted)] px-2 py-0.5 rounded-md border border-[var(--border)]/60">
                        {item.id}
                      </span>
                      {item.listingFor?.toLowerCase() === 'rent' ? (
                        <Badge.ForRent size="xs" variant="pastel" className="h-[19px] text-[9.5px]">Rent</Badge.ForRent>
                      ) : (
                        <Badge.ForSale size="xs" variant="pastel" className="h-[19px] text-[9.5px]">Sale</Badge.ForSale>
                      )}
                      <Badge.Category
                        type={item.category || 'Residential'}
                        size="xs"
                        className="font-medium text-[9.5px] h-[19px] tracking-tight shadow-none"
                      />
                      {item.itemType === 'property' && item.keyHandover && (
                        <span className="inline-flex items-center gap-1 px-1.5 h-[19px] rounded-md text-[9.5px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                          <Key size={9} /> Key Ready
                        </span>
                      )}
                    </div>
                    <div className="shrink-0">
                      {getStatusBadge(item.status, 'xs')}
                    </div>
                  </div>

                  {/* Title & Specifications */}
                  <div>
                    <h3
                      className="font-semibold text-sm text-[var(--text-primary)] hover:text-brand transition-colors [overflow-wrap:anywhere] leading-snug"
                      title={item.title}
                    >
                      {item.title}
                    </h3>
                    {[item.bhk, item.area].filter(Boolean).length > 0 && (
                      <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] mt-1 font-medium">
                        <span>{[item.bhk, item.area].filter(Boolean).join(' · ')}</span>
                      </div>
                    )}
                  </div>

                  {/* Location & Price Strip */}
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] min-w-0">
                      <MapPin size={13} className="text-brand shrink-0 opacity-80" />
                      <span className="[overflow-wrap:anywhere]">{item.locality ? `${item.locality}, ${item.city}` : item.city}</span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="font-bold text-sm text-[var(--text-primary)] block leading-tight">
                        {item.price}
                      </span>
                    </div>
                  </div>

                  {/* Owner/Seller & Submitted Date */}
                  <div className="flex items-center justify-between gap-2 text-xs pt-2 border-t border-[var(--border)]/50 text-[var(--text-muted)]">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5 [overflow-wrap:anywhere]">
                      <span className="font-medium text-[var(--text-primary)] [overflow-wrap:anywhere]">{item.ownerName}</span>
                      <span className="font-mono text-[11px] text-[var(--text-muted)] [overflow-wrap:anywhere]">({item.ownerPhone})</span>
                    </div>
                    <span className="text-[11px] shrink-0 text-[var(--text-muted)]">{item.submittedDate}</span>
                  </div>

                  {/* Action Buttons (Clean 2-Row Mobile Layout) */}
                  <div className="space-y-2 pt-1" onClick={(e) => e.stopPropagation()}>
                    {/* Row 1: Primary Inspection & Edit */}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openReviewDrawer(item)}
                        className="min-h-11 flex-1 py-2 px-2 rounded-lg text-xs font-semibold whitespace-nowrap bg-[var(--bg-muted)] hover:bg-brand hover:text-white text-[var(--text-primary)] border border-[var(--border)] transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs active:scale-98"
                      >
                        <Eye size={13} />
                        <span>Review Details</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openReviewDrawer(item, true)}
                        className="py-2 px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap bg-blue-500/10 hover:bg-blue-600 text-blue-700 dark:text-blue-300 hover:text-white border border-blue-500/25 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs active:scale-98"
                        title="Edit Listing & Media on this page"
                      >
                        <Pencil size={12} strokeWidth={2.2} />
                        <span>Edit</span>
                      </button>
                    </div>

                    {/* Row 2: Status Actions (Approve / Mark Sold / Relist / Reject) */}
                    <div className="flex items-center gap-2">
                      {item.status !== 'Approved' && item.status !== 'Sold' && (
                        <button
                          type="button"
                          onClick={() => handleApproveClick(item)}
                          disabled={isSubmittingAction}
                          className="min-h-11 flex-1 py-2 px-2 rounded-lg text-xs font-semibold whitespace-nowrap bg-emerald-600 hover:bg-emerald-700 text-white transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs active:scale-98 disabled:opacity-50"
                          title="Approve & Publish Live"
                        >
                          <Check size={13} strokeWidth={2.5} />
                          <span>Approve</span>
                        </button>
                      )}

                      {item.status === 'Approved' && !item.isSold && (
                        <button
                          type="button"
                          onClick={() => handleToggleSold(item, true)}
                          disabled={isSubmittingAction}
                          className="min-h-11 flex-1 py-2 px-2 rounded-lg text-xs font-semibold whitespace-nowrap bg-amber-600 hover:bg-amber-700 text-white transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs active:scale-98 disabled:opacity-50"
                          title="Mark as Sold Out"
                        >
                          <Tag size={13} strokeWidth={2.2} />
                          <span>Mark Sold</span>
                        </button>
                      )}

                      {(item.status === 'Sold' || item.isSold) && (
                        <button
                          type="button"
                          onClick={() => handleToggleSold(item, false)}
                          disabled={isSubmittingAction}
                          className="min-h-11 flex-1 py-2 px-2 rounded-lg text-xs font-semibold whitespace-nowrap bg-emerald-600 hover:bg-emerald-700 text-white transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs active:scale-98 disabled:opacity-50"
                          title="Relist as Available"
                        >
                          <RotateCcw size={13} />
                          <span>Relist</span>
                        </button>
                      )}

                      {item.status !== 'Rejected' && item.status !== 'Sold' && (
                        <button
                          type="button"
                          onClick={() => { setSelectedItem(item); setShowRejectModal(true); }}
                          disabled={isSubmittingAction}
                          className="min-h-11 flex-1 py-2 px-2 rounded-lg text-xs font-semibold whitespace-nowrap bg-rose-500/15 hover:bg-rose-600 text-rose-700 dark:text-rose-400 hover:text-white border border-rose-500/25 transition-all cursor-pointer flex items-center justify-center gap-1.5 active:scale-98 disabled:opacity-50"
                          title="Reject Listing"
                        >
                          <X size={13} strokeWidth={2.5} />
                          <span>Reject</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ── DESKTOP & TABLET DATA TABLE: (Hidden on Mobile, Visible on md+) ── */}
          <div role="region" aria-label="All listing table columns" tabIndex={0} className={`${showAllColumns ? 'block' : 'hidden'} xl:block w-full max-w-full overflow-x-auto overscroll-x-contain custom-scrollbar focus-visible:outline-2 focus-visible:outline-brand`}>
            <table className="listing-data-table w-full text-left border-collapse table-fixed">
              <colgroup>
                <col className="w-[16%]" />
                <col className="w-[10%]" />
                <col className="w-[12%]" />
                <col className="w-[10%]" />
                <col className="w-[6%]" />
                <col className="w-[11%]" />
                <col className="w-[9%]" />
                <col className="w-[9.5%]" />
                <col className="w-[16.5%]" />
              </colgroup>
              <thead className="bg-[var(--bg-muted)]/40 text-[var(--text-muted)] uppercase text-[9.5px] font-semibold tracking-wider border-b border-[var(--border)] select-none">
                <tr>
                  <th scope="col">Property</th>
                  <th scope="col">Category</th>
                  <th scope="col">Location</th>
                  <th scope="col" className="listing-number-cell">Price</th>
                  <th scope="col">Type</th>
                  <th scope="col">Seller / Owner</th>
                  <th scope="col">Submitted</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]/60 text-xs">
                {filteredList.map((item) => {
                  return (
                    <tr
                      key={item._id}
                      onClick={() => openReviewDrawer(item)}
                      className="hover:bg-[var(--bg-muted)]/35 transition-colors cursor-pointer group"
                    >
                      {/* Property Info (No Images, Clean Typography) */}
                      <td className="listing-data-cell">
                        <div className="min-w-0">
                          <span
                            className="font-semibold text-xs text-[var(--text-primary)] group-hover:text-brand transition-colors [overflow-wrap:anywhere] block leading-snug"
                            title={item.title}
                          >
                            {item.title}
                          </span>
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[10.5px] text-[var(--text-muted)] font-mono mt-0.5 leading-tight">
                            <span className="font-medium text-[var(--text-secondary)]">{item.id}</span>
                            {[item.bhk, item.area].filter(Boolean).length > 0 && (
                              <>
                                <span className="text-[var(--border)] font-sans">•</span>
                                <span className="font-sans text-[var(--text-muted)] [overflow-wrap:anywhere]">
                                  {[item.bhk, item.area].filter(Boolean).join(' · ')}
                                </span>
                              </>
                            )}
                            <span className="text-[var(--border)] font-sans">•</span>
                            {item.investmentScore?.overall > 0 ? (
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); openScoreModal(item); }}
                                className="inline-flex items-center gap-0.5 font-bold text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 hover:bg-amber-500 hover:text-white transition-all cursor-pointer font-sans"
                                title="Click to edit property investment score"
                              >
                                <TrendingUp size={8} /> {Number(item.investmentScore.overall).toFixed(1)}/10
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); openScoreModal(item); }}
                                className="text-[9px] text-amber-600 dark:text-amber-400 hover:underline cursor-pointer font-sans"
                                title="Click to add investment score"
                              >
                                + Score
                              </button>
                            )}
                            {item.itemType === 'property' && item.keyHandover && (
                              <span
                                className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 font-sans"
                                title="Ready for Key Handover"
                              >
                                <Key size={8} /> Key Ready
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Category (Residential / Commercial Aligned Badges) */}
                      <td className="listing-data-cell whitespace-nowrap">
                        <Badge.Category
                          type={item.category || 'Residential'}
                          size="xs"
                          className="min-w-[78px] px-2 justify-center text-center font-medium text-[9.5px] h-[19px] tracking-tight shadow-none whitespace-nowrap"
                        />
                      </td>

                      {/* Location */}
                      <td className="listing-data-cell">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-primary)] [overflow-wrap:anywhere]">
                            <MapPin size={11} className="text-brand shrink-0 opacity-80" />
                            <span className="[overflow-wrap:anywhere]">{item.locality || item.city}</span>
                          </div>
                          {item.locality && item.city && (
                            <span className="text-[10px] text-[var(--text-muted)] block pl-4 [overflow-wrap:anywhere] leading-tight mt-0.5 capitalize">
                              {item.city}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Price */}
                      <td className="listing-data-cell listing-number-cell">
                        <span className="font-semibold text-xs text-[var(--text-primary)] block leading-tight">
                          {item.price}
                        </span>
                        {item.commissionDiscount?.enabled && item.commissionDiscount?.discountAmount > 0 && (
                          <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 mt-1 cursor-help max-w-full [overflow-wrap:anywhere]" title={`Admin Commission Discount: -${formatCurrency(item.commissionDiscount.discountAmount)} (100% borne by Admin)`}>
                            <Sparkles size={8} className="shrink-0" /> -{formatCurrency(item.commissionDiscount.discountAmount)} Disc
                          </span>
                        )}
                      </td>

                      {/* Listing Type (Sale / Rent Badge) */}
                      <td className="listing-data-cell whitespace-nowrap">
                        {item.listingFor?.toLowerCase() === 'rent' ? (
                          <Badge.ForRent size="xs" variant="pastel" className="min-w-[40px] justify-center text-[9.5px] h-[19px] font-medium tracking-tight shadow-none whitespace-nowrap">Rent</Badge.ForRent>
                        ) : (
                          <Badge.ForSale size="xs" variant="pastel" className="min-w-[40px] justify-center text-[9.5px] h-[19px] font-medium tracking-tight shadow-none whitespace-nowrap">Sale</Badge.ForSale>
                        )}
                      </td>

                      {/* Seller Info */}
                      <td className="listing-data-cell">
                        <div className="min-w-0">
                          <span className="font-medium text-xs text-[var(--text-primary)] [overflow-wrap:anywhere] block leading-tight">
                            {item.ownerName}
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)] block [overflow-wrap:anywhere] font-mono leading-tight mt-0.5">
                            {item.ownerPhone}
                          </span>
                        </div>
                      </td>

                      {/* Submitted Date */}
                      <td className="listing-data-cell whitespace-nowrap text-[11px] text-[var(--text-secondary)]">
                        {item.submittedDate}
                      </td>

                      {/* Status */}
                      <td className="listing-data-cell whitespace-nowrap [&>*]:whitespace-nowrap">
                        {getStatusBadge(item.status, 'xs')}
                      </td>

                      {/* Actions (Icon-Only Minimalist Buttons with Perfect Right Spacing) */}
                      <td className="listing-data-cell">
                        <div className="listing-row-actions" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => openReviewDrawer(item)}
                            className="w-6 h-6 rounded-lg flex items-center justify-center bg-[var(--bg-muted)]/70 hover:bg-brand hover:text-white text-[var(--text-secondary)] border border-[var(--border)] transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95"
                            title="Review & Audit Details"
                          >
                            <Eye size={11} />
                          </button>

                          <button
                            type="button"
                            onClick={() => openReviewDrawer(item, true)}
                            className="w-6 h-6 rounded-lg flex items-center justify-center bg-blue-500/10 hover:bg-blue-600 text-blue-700 dark:text-blue-400 hover:text-white border border-blue-500/20 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95"
                            title="Edit Listing & Media on this page"
                          >
                            <Pencil size={10} strokeWidth={2.2} />
                          </button>

                          {item.status !== 'Approved' && item.status !== 'Sold' && (
                            <button
                              type="button"
                              onClick={() => handleApproveClick(item)}
                              disabled={isSubmittingAction}
                              className="w-6 h-6 rounded-lg flex items-center justify-center bg-emerald-500/10 hover:bg-emerald-500 text-emerald-700 dark:text-emerald-400 hover:text-white border border-emerald-500/20 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95 disabled:opacity-50"
                              title="Approve & Set Commission Discount"
                            >
                              <Check size={11} strokeWidth={2.5} />
                            </button>
                          )}

                          {/* Quick Commission Discount settings button for approved properties */}
                          {item.status === 'Approved' && item.itemType === 'property' && (
                            <button
                              type="button"
                              onClick={() => openApprovalAndCommissionModal(item, false)}
                              disabled={isSubmittingAction}
                              className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95 disabled:opacity-50 ${
                                item.commissionDiscount?.enabled && item.commissionDiscount?.discountAmount > 0
                                  ? 'bg-emerald-500/15 hover:bg-emerald-600 text-emerald-700 dark:text-emerald-300 hover:text-white border border-emerald-500/30'
                                  : 'bg-purple-500/10 hover:bg-purple-600 text-purple-700 dark:text-purple-400 hover:text-white border border-purple-500/20'
                              }`}
                              title={item.commissionDiscount?.enabled ? 'Edit Commission Discount (Currently Active)' : 'Add Commission Discount'}
                            >
                              <Percent size={10} strokeWidth={2.5} />
                            </button>
                          )}

                          {/* Quick Investment Score Button */}
                          <button
                            type="button"
                            onClick={() => openScoreModal(item)}
                            disabled={isSubmittingAction}
                            className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95 disabled:opacity-50 ${
                              item.investmentScore?.overall > 0
                                ? 'bg-amber-500/15 hover:bg-amber-600 text-amber-700 dark:text-amber-300 hover:text-white border border-amber-500/30'
                                : 'bg-amber-500/10 hover:bg-amber-500 text-amber-700 dark:text-amber-400 hover:text-white border border-amber-500/20'
                            }`}
                            title={item.investmentScore?.overall > 0 ? `Investment Score: ${Number(item.investmentScore.overall).toFixed(1)}/10 (${item.investmentScore.grade})` : 'Curate Investment Score'}
                          >
                            <TrendingUp size={10} strokeWidth={2.2} />
                          </button>

                          {/* Quick 1-Click Sold Out button for approved listings */}
                          {item.status === 'Approved' && !item.isSold && (
                            <button
                              type="button"
                              onClick={() => handleToggleSold(item, true)}
                              disabled={isSubmittingAction}
                              className="w-6 h-6 rounded-lg flex items-center justify-center bg-amber-500/10 hover:bg-amber-500 text-amber-700 dark:text-amber-400 hover:text-white border border-amber-500/20 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95 disabled:opacity-50"
                              title="Mark as Sold Out (Off-Market)"
                            >
                              <Tag size={10} strokeWidth={2.2} />
                            </button>
                          )}

                          {/* Quick 1-Click Relist button for sold listings */}
                          {(item.status === 'Sold' || item.isSold) && (
                            <button
                              type="button"
                              onClick={() => handleToggleSold(item, false)}
                              disabled={isSubmittingAction}
                              className="w-6 h-6 rounded-lg flex items-center justify-center bg-emerald-500/10 hover:bg-emerald-500 text-emerald-700 dark:text-emerald-400 hover:text-white border border-emerald-500/20 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95 disabled:opacity-50"
                              title="Relist as Available"
                            >
                              <RotateCcw size={10} />
                            </button>
                          )}

                          {item.status !== 'Rejected' && item.status !== 'Sold' && (
                            <button
                              type="button"
                              onClick={() => { setSelectedItem(item); setShowRejectModal(true); }}
                              disabled={isSubmittingAction}
                              className="w-6 h-6 rounded-lg flex items-center justify-center bg-rose-500/10 hover:bg-rose-500 text-rose-700 dark:text-rose-400 hover:text-white border border-rose-500/20 transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95 disabled:opacity-50"
                              title="Reject Listing"
                            >
                              <X size={10} strokeWidth={2.5} />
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
          <div className="px-3.5 py-2 border-t border-[var(--border)] bg-[var(--bg-muted)]/20 flex flex-col sm:flex-row items-center justify-between gap-1 text-[11px] text-[var(--text-muted)] select-none">
            <span>Showing <span className="font-semibold text-[var(--text-primary)]">{filteredList.length}</span> of {activeList.length} listings</span>
            <span>{activePipeline === 'properties' ? 'Owner & Agent properties moderation queue' : 'Developer projects & builder inventory queue'}</span>
          </div>
        </div>
      )}

      {/* ── 05. SLIDE-OVER REVIEW DRAWER ("The Review Workspace") ── */}
      {isDrawerOpen && selectedItem && (
        createPortal((<div className="listing-viewport-overlay fixed inset-0 z-[60] flex justify-end">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs transition-opacity duration-200"
            onClick={() => setIsDrawerOpen(false)}
          />

          {/* Drawer Window */}
          <div className="relative w-full min-w-0 max-w-2xl bg-[var(--bg-surface)] h-dvh shadow-2xl flex flex-col z-10 border-l border-[var(--border)] animate-in slide-in-from-right duration-250">
            
            {/* ── Drawer Header (Mobile-Responsive: stacked rows < sm, inline >= sm) ── */}
            <div className="p-3 sm:p-4 border-b border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 shrink-0 bg-[var(--bg-surface)]">
              <div className="flex items-center justify-between gap-2 min-w-0 w-full sm:w-auto sm:flex-1">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <Badge color="brand" variant="soft" size="sm" className="shrink-0 font-mono text-[10px] sm:text-xs max-w-[140px] sm:max-w-none truncate">
                    {selectedItem.id}
                  </Badge>
                  <h2 className="font-bold text-xs sm:text-base text-[var(--text-primary)] truncate" title={selectedItem.title}>
                    {selectedItem.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  className="sm:hidden w-7 h-7 flex items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
                  title="Close Drawer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="flex items-center flex-wrap gap-1.5 sm:gap-2 w-full sm:w-auto sm:justify-end shrink-0">
                {selectedItem.status !== 'Approved' && (
                  <button
                    type="button"
                    onClick={() => handleApproveClick(selectedItem)}
                    disabled={isSubmittingAction}
                    className="h-7 sm:h-8 px-2.5 sm:px-3 rounded-full text-[11px] sm:text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs cursor-pointer flex items-center gap-1 transition-all active:scale-95 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Check size={12} strokeWidth={2.5} />
                    <span>Approve<span className="hidden sm:inline"> & Set Commission</span></span>
                  </button>
                )}

                {selectedItem.status !== 'Rejected' && (
                  <button
                    type="button"
                    onClick={() => setShowRejectModal(true)}
                    disabled={isSubmittingAction}
                    className="h-7 sm:h-8 px-2.5 sm:px-3 rounded-full text-[11px] sm:text-xs font-semibold bg-red-500/12 text-red-700 dark:text-red-400 hover:bg-red-500 hover:text-white border border-red-500/25 cursor-pointer flex items-center gap-1 transition-all active:scale-95 disabled:opacity-50 whitespace-nowrap"
                  >
                    <X size={12} strokeWidth={2.5} />
                    <span>Reject</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (!isDrawerEditing) {
                      initializeDrawerForm(selectedItem);
                      setIsDrawerEditing(true);
                    } else {
                      setIsDrawerEditing(false);
                    }
                  }}
                  className={`h-7 sm:h-8 px-2.5 sm:px-3 rounded-full text-[11px] sm:text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition-all active:scale-95 whitespace-nowrap ${
                    isDrawerEditing
                      ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-xs'
                      : 'bg-blue-500/12 text-blue-700 dark:text-blue-400 hover:bg-blue-600 hover:text-white border border-blue-500/25'
                  }`}
                  title={isDrawerEditing ? 'Exit Live Edit Mode' : 'Edit Listing & Media on this page'}
                >
                  <Pencil size={11} strokeWidth={2.2} />
                  <span>{isDrawerEditing ? 'Exit Edit' : 'Edit'}<span className="hidden sm:inline">{isDrawerEditing ? '' : ' Listing & Media'}</span></span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  className="hidden sm:flex w-8 h-8 items-center justify-center rounded-full text-[var(--text-muted)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                  title="Close Drawer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* ── Drawer Navigation Tabs ── */}
            <div className="flex items-center gap-4 px-3 sm:px-4 border-b border-[var(--border)]/70 text-[11.5px] sm:text-xs font-bold text-[var(--text-muted)] bg-[var(--bg-muted)]/30 shrink-0 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setActiveDrawerTab('overview')}
                className={`py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeDrawerTab === 'overview' ? 'border-brand text-brand' : 'border-transparent hover:text-[var(--text-primary)]'
                }`}
              >
                Overview & Specs
              </button>
              <button
                type="button"
                onClick={() => setActiveDrawerTab('gallery')}
                className={`py-2.5 border-b-2 transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap shrink-0 ${
                  activeDrawerTab === 'gallery' ? 'border-brand text-brand' : 'border-transparent hover:text-[var(--text-primary)]'
                }`}
              >
                <span>Media Gallery</span>
                <span className="px-1.5 rounded-full text-[10px] bg-[var(--bg-muted)]">
                  {(isDrawerEditing && drawerEditForm ? drawerEditForm.gallery?.length : selectedItem.gallery?.length) || 0}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveDrawerTab('docs')}
                className={`py-2.5 border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeDrawerTab === 'docs' ? 'border-brand text-brand' : 'border-transparent hover:text-[var(--text-primary)]'
                }`}
              >
                Legal & Verification
              </button>
            </div>

            {/* ── Drawer Scrollable Body ── */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain overflow-x-hidden p-3.5 sm:p-5 space-y-4 sm:space-y-5 custom-scrollbar">
              
              {/* If Rejected Alert Banner */}
              {selectedItem.status === 'Rejected' && selectedItem.rejectionReason && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-800 dark:text-rose-300 text-xs flex items-start gap-2.5">
                  <AlertCircle size={16} className="text-rose-500 shrink-0 mt-0.5" />
                  <div>
                    <strong className="block font-bold">Rejection Reason:</strong>
                    <p className="mt-0.5">{selectedItem.rejectionReason}</p>
                  </div>
                </div>
              )}

              {/* If Marked as Sold (Pending 3-Day Confirmation) Alert Banner */}
              {selectedItem.saleStatus === 'marked_as_sold' && (
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-900 dark:text-amber-300 text-xs flex flex-col gap-2.5">
                  <div className="flex items-start gap-2.5">
                    <Clock size={16} className="text-amber-500 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block font-bold">Marked as Sold (Confirmation Pending)</strong>
                      <p className="mt-0.5 text-[11px] opacity-90">
                        This property listing is currently pending 3-day sale confirmation. While pending, the listing remains active and visible in the mobile app.
                        {selectedItem.saleConfirmationDueDate && (
                          <span className="block mt-0.5 font-medium">
                            Due date: {new Date(selectedItem.saleConfirmationDueDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-amber-500/20">
                    <button
                      type="button"
                      onClick={() => { setConfirmSaleAction('confirm'); setShowConfirmSaleModal(true); }}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center gap-1 transition-all cursor-pointer"
                    >
                      <Check size={12} strokeWidth={2.5} />
                      <span>Confirm Sale (Hide from App)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setConfirmSaleAction('cancel'); setShowConfirmSaleModal(true); }}
                      className="px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] text-[var(--text-primary)] border border-[var(--border)] font-bold text-[11px] flex items-center gap-1 transition-all cursor-pointer"
                    >
                      <X size={12} strokeWidth={2.5} />
                      <span>Sale Not Confirmed (Keep Active)</span>
                    </button>
                  </div>
                </div>
              )}

              {/* ── 🌟 LIVE IN-PAGE EDIT MODE ALERT BANNER ── */}
              {isDrawerEditing && drawerEditForm && (
                <div className="p-3.5 rounded-xl bg-slate-900 text-white text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border border-slate-800 shadow-sm animate-in fade-in">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-slate-800 text-blue-400 flex items-center justify-center shrink-0 border border-slate-700">
                      <Pencil size={15} />
                    </div>
                    <div>
                      <strong className="block font-semibold text-white">In-Page Live Edit Mode</strong>
                      <span className="text-[11px] text-slate-300">
                        Editing {selectedItem.title} ({selectedItem.id}). Switch between tabs to edit specs, location, and manage photos/videos.
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsDrawerEditing(false)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-[11px] transition-colors border border-slate-700 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveDrawerEdit}
                      disabled={isSavingListing}
                      className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-[11px] shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      <Check size={13} strokeWidth={2.5} />
                      <span>{isSavingListing ? 'Saving...' : 'Save All Changes'}</span>
                    </button>
                  </div>
                </div>
              )}

              {activeDrawerTab === 'overview' && (
                isDrawerEditing && drawerEditForm ? (
                  <div className="space-y-4 animate-in fade-in duration-200">
                    {/* Basic Info Box */}
                    <div className="p-4 rounded-2xl bg-[var(--bg-muted)]/40 border border-[var(--border)] space-y-3">
                      <div>
                        <label className="text-[11px] font-bold text-[var(--text-muted)] block mb-1">
                          Listing Title <span className="text-red-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={drawerEditForm.title}
                          onChange={(e) => setDrawerEditForm({ ...drawerEditForm, title: e.target.value })}
                          className="w-full h-8 px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs font-bold text-[var(--text-primary)] focus:border-brand focus:outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                          <label className="text-[10.5px] font-semibold text-[var(--text-muted)] block mb-1">Category</label>
                          <select
                            value={drawerEditForm.category}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, category: e.target.value })}
                            className="w-full h-8 px-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:border-brand focus:outline-none"
                          >
                            <option value="Residential">Residential</option>
                            <option value="Commercial">Commercial</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[10.5px] font-semibold text-[var(--text-muted)] block mb-1">Listing For</label>
                          <select
                            value={drawerEditForm.listingFor}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, listingFor: e.target.value })}
                            className="w-full h-8 px-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:border-brand focus:outline-none"
                          >
                            <option value="Sale">Sale</option>
                            <option value="Rent">Rent</option>
                            <option value="Lease">Lease</option>
                            <option value="PG">PG</option>
                            <option value="Resale">Resale</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[10.5px] font-semibold text-[var(--text-muted)] block mb-1">Property Type</label>
                          <input
                            type="text"
                            value={drawerEditForm.propertyType}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, propertyType: e.target.value })}
                            className="w-full h-8 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:border-brand focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                        <div>
                          <label className="text-[10.5px] font-semibold text-[var(--text-muted)] block mb-1">Price (₹)</label>
                          <input
                            type="number"
                            min="0"
                            value={drawerEditForm.price}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDrawerEditForm((prev) => {
                                const next = { ...prev, price: val };
                                if (isDeveloperOrBhkListing(selectedItem) && Array.isArray(prev.bhkConfigurations) && prev.bhkConfigurations.length > 0) {
                                  next.bhkConfigurations = prev.bhkConfigurations.map((r, i) =>
                                    i === 0 ? { ...r, minPrice: val } : r
                                  );
                                }
                                return next;
                              });
                            }}
                            className="w-full h-8 px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs font-mono font-bold text-[var(--text-primary)] focus:border-brand focus:outline-none"
                          />
                          {Number(drawerEditForm.price) > 0 && (
                            <span className="text-[10px] text-brand font-bold mt-0.5 block">
                              Formatted: {formatCurrency(Number(drawerEditForm.price))}
                            </span>
                          )}
                        </div>
                        <div>
                          <label className="text-[10.5px] font-semibold text-[var(--text-muted)] block mb-1">Expected Possession Date</label>
                          <input
                            type="text"
                            value={drawerEditForm.possessionDate}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, possessionDate: e.target.value })}
                            placeholder="e.g. Ready to Move, Dec 2026"
                            className="w-full h-8 px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:border-brand focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Specs Card */}
                    <div className="p-4 rounded-2xl bg-[var(--bg-muted)]/40 border border-[var(--border)] space-y-3">
                      <h4 className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider">Specifications</h4>
                      {isDeveloperOrBhkListing(selectedItem) ? (
                        renderProjectBhkEditor(drawerEditForm, setDrawerEditForm)
                      ) : (
                        <>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div>
                          <label className="text-[10px] text-[var(--text-muted)] block mb-1">BHK / Bedrooms</label>
                          <input
                            type="text"
                            value={drawerEditForm.bedrooms}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, bedrooms: e.target.value })}
                            placeholder="e.g. 2"
                            className="w-full h-7 px-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-[var(--text-muted)] block mb-1">Bathrooms</label>
                          <input
                            type="text"
                            value={drawerEditForm.bathrooms}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, bathrooms: e.target.value })}
                            placeholder="e.g. 2"
                            className="w-full h-7 px-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-[var(--text-muted)] block mb-1">Carpet Area (sqft)</label>
                          <input
                            type="number"
                            value={drawerEditForm.carpetArea}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, carpetArea: e.target.value })}
                            className="w-full h-7 px-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-[var(--text-muted)] block mb-1">Built-up (sqft)</label>
                          <input
                            type="number"
                            value={drawerEditForm.builtUpArea}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, builtUpArea: e.target.value })}
                            className="w-full h-7 px-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs font-mono"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div>
                          <label className="text-[10px] text-[var(--text-muted)] block mb-1">Furnishing</label>
                          <select
                            value={drawerEditForm.furnishing}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, furnishing: e.target.value })}
                            className="w-full h-7 px-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs"
                          >
                            <option value="Unfurnished">Unfurnished</option>
                            <option value="Semi-furnished">Semi-furnished</option>
                            <option value="Fully-furnished">Fully-furnished</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] text-[var(--text-muted)] block mb-1">Facing</label>
                          <select
                            value={drawerEditForm.facingDirection}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, facingDirection: e.target.value })}
                            className="w-full h-7 px-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs"
                          >
                            <option value="">Select Direction</option>
                            <option value="East">East</option>
                            <option value="West">West</option>
                            <option value="North">North</option>
                            <option value="South">South</option>
                            <option value="North-East">North-East</option>
                            <option value="North-West">North-West</option>
                            <option value="South-East">South-East</option>
                            <option value="South-West">South-West</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] text-[var(--text-muted)] block mb-1">Floor No</label>
                          <input
                            type="text"
                            value={drawerEditForm.floorNo}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, floorNo: e.target.value })}
                            className="w-full h-7 px-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-[var(--text-muted)] block mb-1">Total Floors</label>
                          <input
                            type="text"
                            value={drawerEditForm.totalFloors}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, totalFloors: e.target.value })}
                            className="w-full h-7 px-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] text-[var(--text-muted)] block mb-1">Parking</label>
                        <input
                          type="text"
                          value={drawerEditForm.parking}
                          onChange={(e) => setDrawerEditForm({ ...drawerEditForm, parking: e.target.value })}
                          placeholder="e.g. 1 Covered, Open"
                          className="w-full h-7 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs"
                        />
                      </div>
                        </>
                      )}
                    </div>

                    {/* Location Card */}
                    <div className="p-4 rounded-2xl bg-[var(--bg-muted)]/40 border border-[var(--border)] space-y-2.5">
                      <h4 className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider">Location & Address</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="text-[10px] text-[var(--text-muted)] block mb-1">Locality / Landmark</label>
                          <input
                            type="text"
                            value={drawerEditForm.locality}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, locality: e.target.value })}
                            className="w-full h-7 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-[var(--text-muted)] block mb-1">City</label>
                          <input
                            type="text"
                            value={drawerEditForm.city}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, city: e.target.value })}
                            className="w-full h-7 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div className="sm:col-span-2">
                          <label className="text-[10px] text-[var(--text-muted)] block mb-1">Full Address</label>
                          <input
                            type="text"
                            value={drawerEditForm.fullAddress}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, fullAddress: e.target.value })}
                            className="w-full h-7 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-[var(--text-muted)] block mb-1">Pincode</label>
                          <input
                            type="text"
                            value={drawerEditForm.pincode}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, pincode: e.target.value })}
                            className="w-full h-7 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs font-mono"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Amenities & Description */}
                    <div className="p-4 rounded-2xl bg-[var(--bg-muted)]/40 border border-[var(--border)] space-y-2.5">
                      <div>
                        <label className="text-[10.5px] font-bold text-[var(--text-muted)] block mb-1">Amenities (comma separated)</label>
                        <input
                          type="text"
                          value={drawerEditForm.amenities}
                          onChange={(e) => setDrawerEditForm({ ...drawerEditForm, amenities: e.target.value })}
                          className="w-full h-7 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[10.5px] font-bold text-[var(--text-muted)] block">
                            Property / Project Description
                          </label>
                          <span className="text-[10px] text-[var(--text-muted)]">
                            {(drawerEditForm.description || '').length} characters
                          </span>
                        </div>
                        <textarea
                          rows={4}
                          value={drawerEditForm.description}
                          onChange={(e) => setDrawerEditForm({ ...drawerEditForm, description: e.target.value })}
                          placeholder="Write key selling points, highlights, nearby landmarks, society specifications, interior details, etc..."
                          className="w-full p-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs leading-relaxed focus:outline-none focus:ring-1 focus:ring-brand"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[10.5px] font-bold text-[var(--text-muted)] flex items-center gap-1.5">
                            <span>User Note for Admin (Optional & Private)</span>
                            <span className="px-1.5 py-0.5 rounded text-[9px] bg-amber-500/15 text-amber-500 font-semibold border border-amber-500/20">Admin Only</span>
                          </label>
                          <span className="text-[10px] text-[var(--text-muted)]">
                            {(drawerEditForm.adminNote || '').length} characters
                          </span>
                        </div>
                        <textarea
                          rows={3}
                          value={drawerEditForm.adminNote || ''}
                          onChange={(e) => setDrawerEditForm({ ...drawerEditForm, adminNote: e.target.value })}
                          placeholder="Private user note uploaded during listing creation (visible only to admin)..."
                          className="w-full p-2.5 rounded-lg bg-[var(--bg-surface)] border border-amber-500/30 text-xs leading-relaxed focus:outline-none focus:ring-1 focus:ring-brand"
                        />
                      </div>
                    </div>

                    {/* Seller Profile */}
                    <div className="p-4 rounded-2xl bg-[var(--bg-muted)]/40 border border-[var(--border)] space-y-2.5">
                      <h4 className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider">Seller & Owner Profile</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="text-[10px] text-[var(--text-muted)] block mb-1">Owner / Developer Name</label>
                          <input
                            type="text"
                            value={drawerEditForm.ownerName}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, ownerName: e.target.value })}
                            className="w-full h-7 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-[var(--text-muted)] block mb-1">Role / Listed As</label>
                          <select
                            value={drawerEditForm.listingAs}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, listingAs: e.target.value })}
                            className="w-full h-7 px-2 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs"
                          >
                            <option value="Owner">Owner</option>
                            <option value="Agent / Broker">Agent / Broker</option>
                            <option value="Developer / Builder">Developer / Builder</option>
                            <option value="Builder">Builder</option>
                            <option value="Agent">Agent</option>
                          </select>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="text-[10px] text-[var(--text-muted)] block mb-1">Phone</label>
                          <input
                            type="text"
                            value={drawerEditForm.ownerPhone}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, ownerPhone: e.target.value })}
                            className="w-full h-7 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] text-[var(--text-muted)] block mb-1">Email</label>
                          <input
                            type="email"
                            value={drawerEditForm.ownerEmail}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, ownerEmail: e.target.value })}
                            className="w-full h-7 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                <div className="space-y-5">
                  {/* Price & Summary Header Box */}
                  <div className="p-3 sm:p-4 rounded-2xl bg-[var(--bg-muted)]/50 border border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="min-w-0">
                      <span className="text-[11px] text-[var(--text-muted)] font-medium block">
                        Listing Price ({selectedItem.listingFor})
                      </span>
                      <div className="flex items-baseline flex-wrap gap-x-2">
                        <span className="text-xl sm:text-2xl font-black text-brand tracking-tight">
                          {selectedItem.price}
                        </span>
                        {selectedItem.pricePerSqFt && (
                          <span className="text-xs text-[var(--text-muted)] font-medium">
                            ({selectedItem.pricePerSqFt})
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center flex-wrap gap-2 shrink-0">
                      {selectedItem.listingFor === 'Rent' ? (
                        <Badge.ForRent size="sm" />
                      ) : (
                        <Badge.ForSale size="sm" />
                      )}
                      {getStatusBadge(selectedItem.status, 'sm')}
                    </div>
                  </div>

                  {/* ── Admin Commission & Commission Discount Section (Overview Card) ── */}
                  {selectedItem.itemType === 'property' && (
                    <div className="p-3 sm:p-4 rounded-xl bg-[var(--bg-muted)]/40 border border-[var(--border)] space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="flex items-start sm:items-center gap-2 min-w-0">
                          <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                            <BadgePercent size={15} />
                          </div>
                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-[var(--text-primary)] leading-snug">Admin Commission & Platform Discount</h4>
                            <span className="text-[10px] text-[var(--text-muted)] block leading-snug">Discount strictly deducted from platform commission (0% seller impact)</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => openApprovalAndCommissionModal(selectedItem, selectedItem.status !== 'Approved')}
                          className="w-full sm:w-auto px-2.5 py-1.5 sm:py-1 rounded-lg text-[11px] font-bold bg-brand/10 hover:bg-brand text-brand hover:text-white border border-brand/20 transition-all cursor-pointer shrink-0 whitespace-nowrap text-center"
                        >
                          {selectedItem.status === 'Approved' ? 'Modify Commission' : 'Configure & Approve'}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                        <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)]/60 min-w-0">
                          <span className="text-[10px] text-[var(--text-muted)] block">Platform Commission</span>
                          <span className="font-bold text-[var(--text-primary)] break-words">
                            {checkIsBuilder(selectedItem)
                              ? '0% (Builder Listing)'
                              : `${selectedItem.adminCommission?.type === 'fixed' ? 'Fixed' : `${selectedItem.adminCommission?.rate ?? 2}%`} • ${formatCurrency(selectedItem.adminCommission?.amount || 0)}`}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)]/60 min-w-0">
                          <span className="text-[10px] text-[var(--text-muted)] block">Commission Discount</span>
                          <span className={`font-bold break-words ${selectedItem.commissionDiscount?.enabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--text-muted)]'}`}>
                            {selectedItem.commissionDiscount?.enabled
                              ? `-${formatCurrency(selectedItem.commissionDiscount?.discountAmount || 0)} (${selectedItem.commissionDiscount?.discountType === 'percentage' ? `${selectedItem.commissionDiscount?.discountValue}%` : 'Fixed'})`
                              : 'No Discount'}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)]/60 min-w-0">
                          <span className="text-[10px] text-[var(--text-muted)] block">Net Admin Earning</span>
                          <span className="font-bold text-brand break-words">
                            {formatCurrency(selectedItem.commissionDiscount?.netCommission ?? selectedItem.adminCommission?.amount ?? 0)}
                          </span>
                        </div>
                      </div>

                      {selectedItem.commissionDiscount?.notes && (
                        <div className="text-[11px] text-[var(--text-muted)] bg-[var(--bg-surface)]/60 px-3 py-1.5 rounded-lg border border-[var(--border)]/40 italic break-words">
                          "{selectedItem.commissionDiscount.notes}"
                        </div>
                      )}
                    </div>
                  )}

                  {/* ── Admin Curated Investment Score Card (Drawer Overview) ── */}
                  <div className="p-3 sm:p-4 rounded-xl bg-[var(--bg-muted)]/40 border border-[var(--border)] space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-start sm:items-center gap-2 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                          <TrendingUp size={15} />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center flex-wrap gap-1.5">
                            <h4 className="text-xs font-bold text-[var(--text-primary)]">Property Investment Score</h4>
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border shrink-0 ${
                              (selectedItem.investmentScore?.overall || 0) >= 8.0
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                                : (selectedItem.investmentScore?.overall || 0) >= 6.5
                                ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30'
                                : (selectedItem.investmentScore?.overall || 0) >= 5.0
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                                : 'bg-gray-500/15 text-gray-700 dark:text-gray-300 border-gray-500/30'
                            }`}>
                              {selectedItem.investmentScore?.grade || 'Not Rated'}
                            </span>
                          </div>
                          <span className="text-[10px] text-[var(--text-muted)] block">Curated 5-metric algorithm shown on mobile app</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                        <div className="text-left sm:text-right">
                          <span className="text-base font-black text-[var(--text-primary)]">
                            {selectedItem.investmentScore?.overall ? Number(selectedItem.investmentScore.overall).toFixed(1) : '0.0'}
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)] font-bold"> / 10</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => openScoreModal(selectedItem)}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-500/10 hover:bg-amber-500 text-amber-700 dark:text-amber-400 hover:text-white border border-amber-500/25 transition-all cursor-pointer whitespace-nowrap"
                        >
                          {selectedItem.investmentScore?.overall > 0 ? 'Edit Score' : '+ Add Score'}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                      {[
                        { label: 'Connectivity', val: selectedItem.investmentScore?.metrics?.connectivity },
                        { label: 'Rental Yield', val: selectedItem.investmentScore?.metrics?.rentalPotential },
                        { label: 'Growth', val: selectedItem.investmentScore?.metrics?.growthPotential },
                        { label: 'Family Living', val: selectedItem.investmentScore?.metrics?.familyLiving },
                        { label: 'Future Demand', val: selectedItem.investmentScore?.metrics?.futureDemand },
                      ].map((m, idx) => (
                        <div key={idx} className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)]/60 text-center">
                          <span className="text-[9.5px] text-[var(--text-muted)] block truncate">{m.label}</span>
                          <span className="text-xs font-bold text-[var(--text-primary)]">
                            {m.val !== undefined && m.val !== null ? `${Number(m.val).toFixed(1)}/10` : '—'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Multiple BHK Options & Custom Pricing (strictly ONLY BHK and its custom Price) */}
                  {selectedItem.bhkConfigurations?.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between mb-2.5">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                          BHK Options & Pricing
                        </h3>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-brand/10 text-brand border border-brand/20">
                          {selectedItem.bhkConfigurations.length} Configurations
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                        {selectedItem.bhkConfigurations.map((bhkItem, idx) => (
                          <div
                            key={idx}
                            className="p-3 rounded-xl bg-[var(--bg-muted)]/40 border border-[var(--border)] flex flex-col justify-between gap-1.5"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-1 mb-1">
                                <span className="text-xs font-extrabold text-[var(--text-primary)]">
                                  {bhkItem.bhk || bhkItem.bhkType}
                                </span>
                                {bhkItem.carpetArea > 0 && (
                                  <span className="text-[10px] text-[var(--text-muted)] font-medium">
                                    {bhkItem.carpetArea.toLocaleString('en-IN')} sqft
                                  </span>
                                )}
                              </div>
                              <span className="text-sm font-black text-emerald-600 dark:text-emerald-400 block">
                                {(() => {
                                  const minP = Number(bhkItem.price ?? bhkItem.minPrice) || 0;
                                  const maxP = Number(bhkItem.maxPrice) || minP;
                                  if (minP <= 0) return 'Price on Request';
                                  return maxP > minP
                                    ? `${formatCurrency(minP)} - ${formatCurrency(maxP)}`
                                    : formatCurrency(minP);
                                })()}
                              </span>
                            </div>
                            {bhkItem.planImage && (
                              <a
                                href={bhkItem.planImage}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={`inline-flex items-center justify-between gap-1 text-[11px] font-bold px-2.5 py-1.5 rounded-lg border mt-1.5 transition-all shadow-2xs ${
                                  bhkItem.isPdf || String(bhkItem.planImage).toLowerCase().includes('.pdf')
                                    ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border-rose-500/30'
                                    : 'bg-brand/10 hover:bg-brand/20 text-brand border-brand/25'
                                }`}
                              >
                                <span className="flex items-center gap-1.5 truncate">
                                  {bhkItem.isPdf || String(bhkItem.planImage).toLowerCase().includes('.pdf') ? (
                                    <>
                                      <FileText size={12} className="shrink-0 text-rose-600 dark:text-rose-400" />
                                      <span className="truncate">View Floor Plan (PDF)</span>
                                    </>
                                  ) : (
                                    <>
                                      <span>📐</span>
                                      <span className="truncate">View Floor Plan</span>
                                    </>
                                  )}
                                </span>
                                <ExternalLink size={10} className="shrink-0 opacity-70" />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Multiple RERA Registrations (Developer / Builder Inventory) */}
                  {selectedItem.reraNumbers?.length > 0 && (
                    <div className="p-3.5 rounded-2xl bg-emerald-500/5 border border-emerald-500/20">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-1.5">
                          <ShieldCheck size={14} className="text-emerald-500" />
                          <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                            RERA Registrations ({selectedItem.reraNumbers.length})
                          </h3>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                          RERA Verified
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {selectedItem.reraNumbers.map((rItem, idx) => {
                          const reraVal = typeof rItem === 'string' ? rItem : (rItem.reraNumber || '');
                          const nameVal = typeof rItem === 'string' ? `Phase ${idx + 1}` : (rItem.name || '');
                          return (
                            <div
                              key={idx}
                              className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs shadow-xs"
                            >
                              {nameVal && (
                                <span className="font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded text-[10.5px]">
                                  {nameVal}
                                </span>
                              )}
                              <span className="font-mono font-bold text-[var(--text-primary)]">{reraVal}</span>
                              <button
                                type="button"
                                onClick={() => copyToClipboard(reraVal, nameVal || `RERA #${idx + 1}`)}
                                className="text-[var(--text-muted)] hover:text-brand transition-colors cursor-pointer"
                                title="Copy RERA"
                              >
                                <Copy size={11} />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Core Specifications Grid */}
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2.5">
                      Property Specifications
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                      <div className="p-2.5 rounded-xl bg-[var(--bg-muted)]/30 border border-[var(--border)]/60">
                        <span className="text-[10px] text-[var(--text-muted)] block">Configuration</span>
                        <strong className="text-[var(--text-primary)]">{selectedItem.bhk || 'N/A'}</strong>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[var(--bg-muted)]/30 border border-[var(--border)]/60">
                        <span className="text-[10px] text-[var(--text-muted)] block">Carpet Area</span>
                        <strong className="text-[var(--text-primary)]">{selectedItem.carpetArea || selectedItem.area}</strong>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[var(--bg-muted)]/30 border border-[var(--border)]/60">
                        <span className="text-[10px] text-[var(--text-muted)] block">Furnishing</span>
                        <strong className="text-[var(--text-primary)]">{selectedItem.furnishing}</strong>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[var(--bg-muted)]/30 border border-[var(--border)]/60">
                        <span className="text-[10px] text-[var(--text-muted)] block">Facing</span>
                        <strong className="text-[var(--text-primary)]">{selectedItem.facing || 'N/A'}</strong>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[var(--bg-muted)]/30 border border-[var(--border)]/60">
                        <span className="text-[10px] text-[var(--text-muted)] block">Floor</span>
                        <strong className="text-[var(--text-primary)]">{selectedItem.floorInfo || 'N/A'}</strong>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[var(--bg-muted)]/30 border border-[var(--border)]/60 flex flex-col justify-between">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[10px] text-[var(--text-muted)] block">Possession</span>
                          <button
                            type="button"
                            onClick={() => {
                              setIsEditingPossession(prev => !prev);
                              setNewPossessionDate(selectedItem.possessionDate || '');
                            }}
                            className="text-[10px] font-bold text-brand hover:underline cursor-pointer"
                            title="Edit Expected Possession Date"
                          >
                            {isEditingPossession ? 'Close' : 'Edit'}
                          </button>
                        </div>
                        <strong className="text-[var(--text-primary)] block mt-0.5 truncate" title={selectedItem.possessionDate || 'Possession date not specified'}>
                          {selectedItem.possessionDate || 'Possession date not specified'}
                        </strong>
                      </div>
                    </div>

                    {/* Statutory Approvals (OC & CC Status Separated) + Key Handover */}
                    <div className="flex flex-wrap items-center gap-2 mt-2.5">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                          selectedItem.ocReceived
                            ? 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                            : 'bg-[var(--bg-muted)] text-[var(--text-muted)] border-[var(--border)]'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${selectedItem.ocReceived ? 'bg-emerald-500' : 'bg-gray-400'}`} />
                        {selectedItem.ocReceived ? 'OC Received' : 'OC Pending'}
                      </span>

                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                          selectedItem.ccReceived
                            ? 'bg-blue-500/10 text-blue-600 border-blue-500/20'
                            : 'bg-[var(--bg-muted)] text-[var(--text-muted)] border-[var(--border)]'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${selectedItem.ccReceived ? 'bg-blue-500' : 'bg-gray-400'}`} />
                        {selectedItem.ccReceived ? 'CC Received' : 'CC Pending'}
                      </span>

                      {selectedItem.itemType === 'property' && (
                        <button
                          type="button"
                          onClick={(e) => handleToggleKeyHandover(selectedItem, e)}
                          disabled={togglingKeyHandoverId === selectedItem._id}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer disabled:opacity-60 ${
                            selectedItem.keyHandover
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-600 hover:text-white'
                              : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25 hover:bg-emerald-600 hover:text-white hover:border-emerald-600'
                          }`}
                          title="Click to toggle Key Handover status"
                        >
                          <Key size={12} />
                          <span>
                            {togglingKeyHandoverId === selectedItem._id
                              ? 'Updating...'
                              : selectedItem.keyHandover
                                ? 'Key Handover: Ready'
                                : 'Key Handover: Not Ready'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Inline Possession Date Editor */}
                  {isEditingPossession && (
                    <div className="p-3.5 rounded-2xl bg-brand/5 border border-brand/20 space-y-2.5 animate-in fade-in">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                          <Calendar size={13} className="text-brand" />
                          Set Expected Possession (Month & Year)
                        </span>
                        <span className="text-[10px] text-[var(--text-muted)]">
                          Pick Month & Year or milestone
                        </span>
                      </div>
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <input
                          type="text"
                          value={newPossessionDate}
                          onChange={(e) => setNewPossessionDate(e.target.value)}
                          placeholder="e.g. June 2028 or Ready to Move"
                          className="flex-1 px-3 py-1.5 text-xs rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-primary)] focus:outline-none focus:border-brand"
                        />
                        <input
                          type="month"
                          onChange={(e) => {
                            if (e.target.value) {
                              const [year, month] = e.target.value.split('-');
                              const d = new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
                              const formatted = d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
                              setNewPossessionDate(formatted);
                            }
                          }}
                          className="px-2.5 py-1.5 text-xs rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-primary)] focus:outline-none focus:border-brand cursor-pointer"
                          title="Pick Month & Year"
                        />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-brand/10">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {['Ready to Move', 'Immediate', 'Dec 2026', 'Dec 2027', 'June 2028', 'Dec 2028'].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setNewPossessionDate(preset)}
                              className="px-2 py-0.5 text-[10px] font-semibold rounded-md bg-[var(--bg-surface)] hover:bg-brand/10 text-[var(--text-secondary)] hover:text-brand border border-[var(--border)] transition-colors cursor-pointer"
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setIsEditingPossession(false)}
                            className="px-2.5 py-1 text-xs font-medium rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-muted)] cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={isSavingPossession}
                            onClick={handleSavePossessionDate}
                            className="px-3.5 py-1 text-xs font-bold rounded-lg bg-brand text-white hover:bg-brand-dark transition-colors cursor-pointer shadow-xs disabled:opacity-50"
                          >
                            {isSavingPossession ? 'Saving...' : 'Save Date'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Location & Address */}
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2.5">
                      Location & Address
                    </h3>
                    <div className="p-3.5 rounded-2xl bg-[var(--bg-muted)]/30 border border-[var(--border)]/60 text-xs space-y-1.5">
                      <div className="flex items-start gap-2">
                        <MapPin size={14} className="text-brand shrink-0 mt-0.5" />
                        <div>
                          <strong className="text-[var(--text-primary)] block">
                            {selectedItem.fullAddress || selectedItem.location}
                          </strong>
                          <span className="text-[var(--text-muted)]">
                            {selectedItem.city} {selectedItem.pincode && `• ${selectedItem.pincode}`}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Seller / Contact Info */}
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2.5">
                      Seller & Contact Information
                    </h3>
                    <div className="p-3 sm:p-3.5 rounded-2xl bg-[var(--bg-muted)]/30 border border-[var(--border)]/60 text-xs flex items-start sm:items-center justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center flex-wrap gap-1.5">
                          <strong className="text-sm text-[var(--text-primary)] truncate">{selectedItem.ownerName}</strong>
                          <Badge color="brand" variant="pastel" size="xs">
                            {selectedItem.ownerRole}
                          </Badge>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[var(--text-muted)] mt-1">
                          <span className="flex items-center gap-1 whitespace-nowrap">
                            <Phone size={12} className="shrink-0" /> {selectedItem.ownerPhone}
                          </span>
                          <span className="flex items-center gap-1 min-w-0 break-all">
                            <Mail size={12} className="shrink-0" /> {selectedItem.ownerEmail}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(selectedItem.ownerPhone, 'Phone number')}
                        className="p-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] hover:bg-[var(--bg-muted)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer shrink-0"
                        title="Copy phone"
                      >
                        <Copy size={13} />
                      </button>
                    </div>
                  </div>

                  {/* Amenities */}
                  {selectedItem.amenities?.length > 0 && (
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2.5">
                        Amenities & Features
                      </h3>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedItem.amenities.map((am, i) => (
                          <span key={i} className="px-2.5 py-1 rounded-lg text-xs bg-[var(--bg-muted)] text-[var(--text-primary)] border border-[var(--border)]/50">
                            {am}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Description */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                        Listing Description
                      </h3>
                      {!isDrawerEditing && (
                        <button
                          type="button"
                          onClick={() => setIsDrawerEditing(true)}
                          className="text-[11px] font-semibold text-brand hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil size={11} />
                          {selectedItem.description ? 'Edit Description' : 'Add Description'}
                        </button>
                      )}
                    </div>
                    <div className="p-3.5 rounded-xl bg-[var(--bg-muted)]/30 border border-[var(--border)]/60 text-xs text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                      {selectedItem.description ? (
                        selectedItem.description
                      ) : (
                        <div className="flex items-center justify-between text-[var(--text-muted)] italic py-1">
                          <span>No description provided yet by user.</span>
                          <button
                            type="button"
                            onClick={() => setIsDrawerEditing(true)}
                            className="not-italic text-xs font-semibold text-brand hover:underline cursor-pointer"
                          >
                            + Add Description
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* User Private Note for Admin */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                          User Note for Admin
                        </h3>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/20">
                          Admin Only
                        </span>
                      </div>
                      {!isDrawerEditing && (
                        <button
                          type="button"
                          onClick={() => setIsDrawerEditing(true)}
                          className="text-[11px] font-semibold text-brand hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil size={11} />
                          {selectedItem.adminNote ? 'Edit Note' : 'Add Note'}
                        </button>
                      )}
                    </div>
                    <div className="p-3.5 rounded-xl bg-amber-500/5 border border-amber-500/20 text-xs text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                      {selectedItem.adminNote ? (
                        <div>
                          <p className="text-[var(--text-primary)] font-medium">{selectedItem.adminNote}</p>
                          <p className="text-[10px] text-[var(--text-muted)] mt-1.5 flex items-center gap-1">
                            🔒 Private user note submitted during listing creation. Visible only to Admin.
                          </p>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between text-[var(--text-muted)] italic py-1">
                          <span>No private note submitted by user.</span>
                          <button
                            type="button"
                            onClick={() => setIsDrawerEditing(true)}
                            className="not-italic text-xs font-semibold text-brand hover:underline cursor-pointer"
                          >
                            + Add Note
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                )
              )}

              {/* ── GALLERY TAB ── */}
              {activeDrawerTab === 'gallery' && (
                <div className="space-y-4">
                  {/* Top Media Management Bar */}
                  <div className="p-3.5 rounded-2xl bg-[var(--bg-muted)]/40 border border-[var(--border)] space-y-3">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-[var(--text-primary)]">
                            Listing Media ({((isDrawerEditing && drawerEditForm ? drawerEditForm.gallery : selectedItem.gallery)?.length) || 0})
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)] bg-[var(--bg-surface)] px-2 py-0.5 rounded-full border border-[var(--border)]">
                            Photos & Videos
                          </span>
                        </div>
                        <span className="text-[11px] text-[var(--text-muted)] block mt-0.5">
                          Upload, add CDN links, delete, or set the primary cover photo for this approval.
                        </span>
                      </div>

                      {/* Hidden File Input */}
                      <input
                        ref={galleryFileInputRef}
                        type="file"
                        multiple
                        accept="image/*,video/*"
                        className="hidden"
                        onChange={(e) => handleFileUpload(e.target.files, isDrawerEditing)}
                      />

                      <button
                        type="button"
                        onClick={() => galleryFileInputRef.current?.click()}
                        disabled={isUploadingMedia}
                        className="h-8 px-3.5 rounded-xl bg-brand hover:bg-brand/90 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95 disabled:opacity-50 shrink-0"
                      >
                        <Upload size={13} />
                        <span>{isUploadingMedia ? 'Uploading...' : 'Upload Photos / Videos'}</span>
                      </button>
                    </div>

                    {/* Quick Add by URL input */}
                    <div className="flex items-center gap-2 pt-1 border-t border-[var(--border)]/60">
                      <input
                        type="text"
                        value={mediaUrlInput}
                        onChange={(e) => setMediaUrlInput(e.target.value)}
                        placeholder="Or paste direct image / video URL (https://...)..."
                        className="h-8 px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs flex-1 text-[var(--text-primary)] focus:outline-none focus:border-brand"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddMediaUrl(mediaUrlInput, isDrawerEditing);
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => handleAddMediaUrl(mediaUrlInput, isDrawerEditing)}
                        className="h-8 px-3 rounded-lg bg-[var(--bg-surface)] hover:bg-brand hover:text-white border border-[var(--border)] text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                      >
                        <Plus size={13} />
                        <span>Add URL</span>
                      </button>
                    </div>

                    {/* Upload progress banner */}
                    {isUploadingMedia && (
                      <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/25 text-blue-700 dark:text-blue-300 text-xs flex items-center gap-2 animate-pulse">
                        <RefreshCw size={14} className="animate-spin text-blue-600" />
                        <span>Uploading files to storage and attaching to listing...</span>
                      </div>
                    )}
                  </div>

                  {/* Media Grid */}
                  {((isDrawerEditing && drawerEditForm ? drawerEditForm.gallery : selectedItem.gallery)?.length || 0) === 0 ? (
                    <div className="p-10 text-center text-xs text-[var(--text-muted)] bg-[var(--bg-muted)]/20 rounded-2xl border-2 border-dashed border-[var(--border)] space-y-2">
                      <ImageIcon size={32} className="mx-auto text-[var(--text-muted)] opacity-50" />
                      <p className="font-semibold text-[var(--text-primary)]">No media files attached to this listing yet.</p>
                      <p className="text-[11px]">Use the upload button or paste an image/video URL above to add media.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {((isDrawerEditing && drawerEditForm ? drawerEditForm.gallery : selectedItem.gallery) || []).map((media, idx) => (
                        <div
                          key={idx}
                          onClick={() => {
                            if (media.type === 'pdf') {
                              window.open(media.url, '_blank', 'noopener,noreferrer');
                            } else {
                              setActiveLightboxIndex(idx);
                              setLightboxOpen(true);
                            }
                          }}
                          className="relative h-28 rounded-xl overflow-hidden bg-[var(--bg-muted)] border border-[var(--border)] cursor-pointer group shadow-2xs"
                        >
                          {/* Top-Left: Primary badge or Set Primary button */}
                          {idx === 0 ? (
                            <span className="absolute top-1.5 left-1.5 z-20 bg-amber-500 text-white text-[9px] font-black px-1.5 py-0.5 rounded shadow-sm flex items-center gap-0.5 select-none">
                              <Star size={9} fill="white" /> Primary
                            </span>
                          ) : media.type !== 'video' && media.type !== 'pdf' ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSetPrimaryMedia(idx, isDrawerEditing);
                              }}
                              title="Set as primary cover photo"
                              className="absolute top-1.5 left-1.5 z-20 w-6 h-6 rounded-lg bg-black/60 hover:bg-amber-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all cursor-pointer shadow-sm"
                            >
                              <Star size={11} />
                            </button>
                          ) : null}

                          {/* Top-Right: Delete button */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteMediaItem(idx, isDrawerEditing);
                            }}
                            title="Remove this photo / video"
                            className="absolute top-1.5 right-1.5 z-20 w-6 h-6 rounded-lg bg-black/60 hover:bg-rose-600 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all cursor-pointer shadow-sm"
                          >
                            <Trash2 size={11} />
                          </button>

                          {media.type === 'video' ? (
                            <div className="w-full h-full flex items-center justify-center bg-black/90 text-white relative">
                              <video src={media.url} className="w-full h-full object-cover opacity-60" preload="metadata" muted />
                              <div className="absolute inset-0 flex items-center justify-center">
                                <div className="w-9 h-9 rounded-full bg-white/20 backdrop-blur-xs flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                                  <Play size={18} className="fill-white text-white ml-0.5" />
                                </div>
                              </div>
                              <span className="absolute bottom-1.5 right-1.5 bg-black/80 text-white text-[9px] font-bold px-1.5 py-0.5 rounded flex items-center gap-1">
                                <Film size={10} /> Video
                              </span>
                            </div>
                          ) : media.type === 'pdf' ? (
                            <div className="w-full h-full flex flex-col items-center justify-center p-2.5 bg-rose-500/5 hover:bg-rose-500/10 border border-rose-500/20 text-center transition-colors">
                              <div className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-1 group-hover:scale-110 transition-transform">
                                <FileText size={20} />
                              </div>
                              <span className="text-[11px] font-bold text-[var(--text-primary)] truncate max-w-full">
                                {media.label || 'Floor Plan (PDF)'}
                              </span>
                              <span className="text-[9.5px] text-rose-600 dark:text-rose-400 font-semibold flex items-center gap-0.5 mt-0.5">
                                Open PDF <ExternalLink size={9} />
                              </span>
                            </div>
                          ) : (
                            <SmoothImage src={media.url} alt={`Media ${idx}`} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                          )}

                          {media.type !== 'pdf' && (
                            <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white pointer-events-none">
                              <Maximize2 size={16} />
                            </div>
                          )}
                        </div>
                      ))}

                      {/* Add more media quick card */}
                      <div
                        onClick={() => galleryFileInputRef.current?.click()}
                        className="relative h-28 rounded-xl border-2 border-dashed border-[var(--border)] hover:border-brand/70 hover:bg-brand/5 flex flex-col items-center justify-center text-[var(--text-muted)] hover:text-brand cursor-pointer transition-all select-none"
                      >
                        <Upload size={18} />
                        <span className="text-[11px] font-bold mt-1.5">+ Upload Media</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ── LEGAL & DOCS TAB ── */}
              {activeDrawerTab === 'docs' && (
                <div className="space-y-4">
                  {isDrawerEditing && drawerEditForm ? (
                    <div className="p-4 rounded-2xl bg-[var(--bg-muted)]/40 border border-[var(--border)] space-y-3.5 animate-in fade-in duration-200">
                      <div>
                        <label className="text-[11px] font-bold text-[var(--text-muted)] block mb-1">
                          RERA Registration Number
                        </label>
                        <input
                          type="text"
                          value={drawerEditForm.reraNumber}
                          onChange={(e) => setDrawerEditForm({ ...drawerEditForm, reraNumber: e.target.value })}
                          placeholder="e.g. P51800012345 or NA"
                          className="w-full h-8 px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs font-mono font-bold text-[var(--text-primary)] focus:outline-none focus:border-brand"
                        />
                      </div>

                      <div className="p-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] space-y-2.5">
                        <span className="text-xs font-bold text-[var(--text-primary)] block">Statutory Clearances</span>

                        <label className="flex items-center gap-2.5 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={drawerEditForm.ocReceived}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, ocReceived: e.target.checked })}
                            className="w-4 h-4 rounded text-brand focus:ring-brand accent-brand cursor-pointer"
                          />
                          <div>
                            <span className="text-xs font-semibold text-[var(--text-primary)] block">
                              Occupancy Certificate (OC) Received
                            </span>
                            <span className="text-[10px] text-[var(--text-muted)]">
                              Local municipal authority occupancy clearance.
                            </span>
                          </div>
                        </label>

                        <label className="flex items-center gap-2.5 cursor-pointer select-none pt-2 border-t border-[var(--border)]/60">
                          <input
                            type="checkbox"
                            checked={drawerEditForm.ccReceived}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, ccReceived: e.target.checked })}
                            className="w-4 h-4 rounded text-brand focus:ring-brand accent-brand cursor-pointer"
                          />
                          <div>
                            <span className="text-xs font-semibold text-[var(--text-primary)] block">
                              Completion Certificate (CC) Received
                            </span>
                            <span className="text-[10px] text-[var(--text-muted)]">
                              Certifies structural completion of building.
                            </span>
                          </div>
                        </label>

                        <label className="flex items-center gap-2.5 cursor-pointer select-none pt-2 border-t border-[var(--border)]/60">
                          <input
                            type="checkbox"
                            checked={Boolean(drawerEditForm.keyHandover)}
                            onChange={(e) => setDrawerEditForm({ ...drawerEditForm, keyHandover: e.target.checked })}
                            className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-600 accent-emerald-600 cursor-pointer"
                          />
                          <div>
                            <span className="text-xs font-semibold text-[var(--text-primary)] block">
                              Ready for Key Handover
                            </span>
                            <span className="text-[10px] text-[var(--text-muted)]">
                              Immediate physical key handover available for verified buyer/tenant.
                            </span>
                          </div>
                        </label>
                      </div>
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-2xl bg-[var(--bg-muted)]/30 border border-[var(--border)]/60 text-xs flex items-center justify-between">
                      <div>
                        <span className="text-[10px] text-[var(--text-muted)] font-bold block uppercase">
                          RERA Registration Number
                        </span>
                        <strong className="text-sm text-[var(--text-primary)] font-mono">
                          {selectedItem.reraNumber || 'Not Provided / Exempt'}
                        </strong>
                      </div>
                      {selectedItem.reraNumber && (
                        <Badge color="emerald" variant="pastel" size="xs" icon={<Check size={10} strokeWidth={2.8} className="shrink-0" />}>
                          Provided
                        </Badge>
                      )}
                    </div>
                  )}

                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] pt-2">
                    Verification Documents Checklist
                  </h3>

                  {isDrawerEditing && drawerEditForm ? (
                    renderEditableVerificationDocs(drawerEditForm, setDrawerEditForm, selectedItem.itemType === 'project')
                  ) : (
                  <div className="space-y-2 text-xs">
                    {(selectedItem.itemType === 'project'
                      ? [
                          { key: 'reraCertificate', label: 'Developer RERA Certificate' },
                          { key: 'panCard', label: 'Developer PAN Card' },
                          { key: 'masterPlanUrl', label: 'Project Master Plan' },
                          { key: 'floorPlanUrl', label: 'Typical Floor Plan' },
                          { key: 'brochureUrl', label: 'Project E-Brochure (PDF)' },
                        ]
                      : [
                          { key: 'titleDeed', fallbackKey: 'saleDeed', label: 'Title Deed / Sale Deed' },
                          { key: 'occupancyCertificate', label: 'Occupancy Certificate (OC)' },
                          { key: 'completionCertificate', label: 'Completion Certificate (CC)' },
                          { key: 'khataExtract', label: 'Khata / Mutation Extract' },
                          { key: 'electricityBill', label: 'Utility / Electricity Bill' },
                          { key: 'taxReceipt', label: 'Property Tax Receipt' },
                          { key: 'otherDoc', label: 'Other Supporting Document' },
                        ]
                    ).map((doc) => {
                      const docUrl =
                        (selectedItem.itemType === 'project'
                          ? selectedItem.projectDocuments?.[doc.key]
                          : selectedItem.propertyDocuments?.[doc.key] ||
                            (doc.fallbackKey ? selectedItem.propertyDocuments?.[doc.fallbackKey] : '')) || '';
                      return (
                        <div
                          key={doc.key}
                          className="p-2.5 sm:p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] flex items-center justify-between gap-2.5"
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <FileText size={15} className={`shrink-0 ${docUrl ? 'text-brand' : 'text-[var(--text-muted)]'}`} />
                            <span className="font-semibold text-[var(--text-primary)] truncate" title={doc.label}>{doc.label}</span>
                          </div>
                          {docUrl ? (
                            <a
                              href={docUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="px-2.5 py-1 rounded-lg bg-brand/10 hover:bg-brand/20 text-brand font-bold text-[11px] flex items-center gap-1 transition-colors shrink-0 whitespace-nowrap"
                            >
                              <span>View Doc</span>
                              <ExternalLink size={11} />
                            </a>
                          ) : (
                            <span className="text-[10.5px] sm:text-[11px] text-[var(--text-muted)] shrink-0 whitespace-nowrap">Not Uploaded</span>
                          )}
                        </div>
                      );
                    })}

                    {/* Additional Uploaded Documents Array (if any) */}
                    {Array.isArray(selectedItem.documents) &&
                      selectedItem.documents
                        .filter((d) => Boolean(d?.url))
                        .map((doc, idx) => (
                          <div
                            key={`extra-doc-${idx}`}
                            className="p-2.5 sm:p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] flex items-center justify-between gap-2.5"
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <FileText size={15} className="shrink-0 text-brand" />
                              <span className="font-semibold text-[var(--text-primary)] truncate">
                                {doc.name || `Attached Document #${idx + 1}`}
                              </span>
                            </div>
                            <a
                              href={doc.url}
                              target="_blank"
                              rel="noreferrer"
                              className="px-2.5 py-1 rounded-lg bg-brand/10 hover:bg-brand/20 text-brand font-bold text-[11px] flex items-center gap-1 transition-colors shrink-0 whitespace-nowrap"
                            >
                              <span>View Doc</span>
                              <ExternalLink size={11} />
                            </a>
                          </div>
                        ))}
                  </div>
                  )}

                  <div className="space-y-2 text-xs">

                    {/* BHK Floor Plan Documents uploaded by Developer */}
                    {selectedItem.bhkConfigurations?.filter((b) => Boolean(b.planImage)).map((bhk, idx) => (
                      <div
                        key={`bhk-doc-${idx}`}
                        className="p-2.5 sm:p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <FileText size={15} className={`shrink-0 ${bhk.isPdf || String(bhk.planImage).toLowerCase().includes('.pdf') ? 'text-rose-500' : 'text-brand'}`} />
                          <div className="min-w-0">
                            <span className="font-semibold text-[var(--text-primary)] block truncate">
                              Floor Plan — {bhk.bhk}
                            </span>
                            <span className="text-[10px] text-[var(--text-muted)] block truncate">
                              {bhk.isPdf || String(bhk.planImage).toLowerCase().includes('.pdf') ? 'PDF Document' : 'Image Layout'}{bhk.carpetArea ? ` • ${bhk.carpetArea.toLocaleString('en-IN')} sqft` : ''}
                            </span>
                          </div>
                        </div>
                        <a
                          href={bhk.planImage}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-brand/10 hover:bg-brand/20 text-brand font-bold text-[11px] flex items-center gap-1 transition-colors shrink-0 whitespace-nowrap"
                        >
                          <span>View Plan</span>
                          <ExternalLink size={11} />
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* ── Drawer Footer Actions ── */}
            {isDrawerEditing ? (
              <div className="p-3 sm:p-4 border-t border-[var(--border)] bg-[var(--bg-surface)] flex items-center justify-between gap-2 sm:gap-3 shrink-0 shadow-lg">
                <button
                  type="button"
                  onClick={() => setIsDrawerEditing(false)}
                  disabled={isSavingListing}
                  className="h-9 px-3 sm:px-4 rounded-xl border border-[var(--border)] hover:bg-[var(--bg-muted)] text-[var(--text-secondary)] font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Cancel<span className="hidden sm:inline"> Edit</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveDrawerEdit}
                  disabled={isSavingListing}
                  className="h-9 px-3.5 sm:px-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer active:scale-95 disabled:opacity-50 whitespace-nowrap flex-1 sm:flex-initial"
                >
                  <Check size={14} strokeWidth={2.5} className="shrink-0" />
                  <span>
                    {isSavingListing ? (
                      <>Saving<span className="hidden sm:inline"> Changes & Media</span>...</>
                    ) : (
                      <>Save <span className="hidden sm:inline">All Changes & Media</span><span className="sm:hidden">Changes</span></>
                    )}
                  </span>
                </button>
              </div>
            ) : (
              <div className="p-3 sm:p-4 border-t border-[var(--border)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(true)}
                  className="h-8 px-2.5 sm:px-3 rounded-full text-xs font-semibold text-red-600 dark:text-red-400 bg-red-500/10 hover:bg-red-500 hover:text-white border border-red-500/25 transition-all cursor-pointer flex items-center gap-1.5 active:scale-95 whitespace-nowrap"
                >
                  <Trash2 size={13} />
                  <span>Delete</span>
                </button>

                <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                  {/* 1-Click Instant Live Edit on this page */}
                  <button
                    type="button"
                    onClick={() => {
                      initializeDrawerForm(selectedItem);
                      setIsDrawerEditing(true);
                    }}
                    className="h-8 px-2.5 sm:px-3.5 rounded-full text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-xs cursor-pointer flex items-center gap-1.5 transition-all active:scale-95 whitespace-nowrap"
                    title="Live edit listing details and media directly on this page"
                  >
                    <Pencil size={12} strokeWidth={2.2} />
                    <span>Edit<span className="hidden sm:inline"> Listing & Media</span></span>
                  </button>

                  {/* 1-Click Instant Mark as Sold Out */}
                  {selectedItem.status === 'Approved' && !selectedItem.isSold && (
                    <button
                      type="button"
                      onClick={() => handleToggleSold(selectedItem, true)}
                      disabled={isSubmittingAction}
                      className="h-8 px-2.5 sm:px-3.5 rounded-full text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white shadow-xs cursor-pointer flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-50 whitespace-nowrap"
                      title="Instantly mark this listing as Sold Out"
                    >
                      <Tag size={12} strokeWidth={2.2} />
                      <span>Mark Sold</span>
                    </button>
                  )}

                  {/* 1-Click Instant Relist as Available */}
                  {(selectedItem.status === 'Sold' || selectedItem.isSold) && (
                    <button
                      type="button"
                      onClick={() => handleToggleSold(selectedItem, false)}
                      disabled={isSubmittingAction}
                      className="h-8 px-2.5 sm:px-3.5 rounded-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs cursor-pointer flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-50 whitespace-nowrap"
                      title="Relist listing as available on GharMB"
                    >
                      <RotateCcw size={12} />
                      <span>Relist</span>
                    </button>
                  )}

                  {selectedItem.status !== 'Approved' && selectedItem.status !== 'Sold' && (
                    <button
                      type="button"
                      onClick={() => handleApproveClick(selectedItem)}
                      disabled={isSubmittingAction}
                      className="h-8 px-3 sm:px-4 rounded-full text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs cursor-pointer flex items-center gap-1.5 transition-all active:scale-95 disabled:opacity-50 whitespace-nowrap"
                    >
                      <Check size={12} strokeWidth={2.5} />
                      <span>Approve<span className="hidden sm:inline"> & Set Commission</span></span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>), document.body)
      )}

      {/* ── 06. QUICK REJECTION MODAL ── */}
      {showRejectModal && selectedItem && (
        createPortal((<div className="listing-viewport-overlay fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setShowRejectModal(false)} />
          <div className="relative w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl shadow-2xl p-4 sm:p-5 z-10 space-y-4 animate-in zoom-in-95 duration-200 max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">Reject Property Listing</h3>
                <p className="text-xs text-[var(--text-muted)]">{selectedItem.title} ({selectedItem.id})</p>
              </div>
              <button
                type="button"
                onClick={() => setShowRejectModal(false)}
                className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-[var(--text-muted)] block">Select Reason for Rejection:</label>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {QUICK_REJECTION_REASONS.map((reason) => (
                  <label
                    key={reason}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                      selectedRejectReason === reason
                        ? 'border-brand bg-brand/5 text-brand font-bold'
                        : 'border-[var(--border)] hover:bg-[var(--bg-muted)] text-[var(--text-primary)]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="rejectReason"
                      value={reason}
                      checked={selectedRejectReason === reason}
                      onChange={() => setSelectedRejectReason(reason)}
                      className="accent-brand"
                    />
                    <span>{reason}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[var(--text-muted)] block">Additional Note (Optional):</label>
              <textarea
                rows={2}
                value={customRejectNote}
                onChange={(e) => setCustomRejectNote(e.target.value)}
                placeholder="Specific instructions for seller..."
                className="w-full px-3 py-2 border border-[var(--border)] rounded-xl bg-[var(--bg-muted)]/40 text-xs text-[var(--text-primary)] outline-none focus:border-brand"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => setShowRejectModal(false)}
                className="h-8 px-4 border border-[var(--border)] hover:bg-[var(--bg-muted)] text-[var(--text-primary)] rounded-full text-xs font-semibold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleUpdateStatus(selectedItem, 'Rejected', customRejectNote ? `${selectedRejectReason}: ${customRejectNote}` : selectedRejectReason)}
                disabled={isSubmittingAction}
                className="h-8 px-4 bg-red-600 hover:bg-red-700 text-white rounded-full text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>), document.body)
      )}

      {/* ── 07. DELETE CONFIRMATION MODAL ── */}
      {showDeleteModal && selectedItem && (
        createPortal((<div className="listing-viewport-overlay fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setShowDeleteModal(false)} />
          <div className="relative w-full max-w-sm bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl shadow-2xl p-5 z-10 space-y-4 max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain">
            <div className="w-10 h-10 rounded-2xl bg-rose-500/12 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 size={20} />
            </div>
            <div className="text-center">
              <h3 className="text-sm font-bold text-[var(--text-primary)]">Permanently Delete Listing?</h3>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Are you sure you want to delete <strong className="text-[var(--text-primary)]">{selectedItem.title}</strong>? This action cannot be undone.
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 py-2 border border-[var(--border)] hover:bg-[var(--bg-muted)] text-[var(--text-primary)] rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteListing}
                disabled={isDeleting}
                className="flex-1 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>), document.body)
      )}

      {/* ── 07B. MARK AS SOLD MODAL (REQUIREMENT 15) ── */}
      {showMarkSoldModal && selectedItem && (
        createPortal((<div className="listing-viewport-overlay fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setShowMarkSoldModal(false)} />
          <div className="relative w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl shadow-2xl p-4 sm:p-5 z-10 space-y-4 animate-in zoom-in-95 duration-200 max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">Mark Property as Sold</h3>
                <p className="text-xs text-[var(--text-muted)]">{selectedItem.title} ({selectedItem.id})</p>
              </div>
              <button
                type="button"
                onClick={() => setShowMarkSoldModal(false)}
                className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-900 dark:text-amber-300">
                <p className="font-semibold">
                  When marked as sold, a sale confirmation notification will be triggered after 3 days.
                </p>
                <p className="mt-1 text-[11px] opacity-90">
                  While confirmation is pending, the listing remains active and visible in the mobile app.
                </p>
              </div>

              <div>
                <label className="text-xs font-bold text-[var(--text-muted)] block mb-1">
                  Confirmation Trigger (Days):
                </label>
                <input
                  type="number"
                  min="0"
                  max="30"
                  value={markSoldDays}
                  onChange={(e) => setMarkSoldDays(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] text-[var(--text-primary)] text-xs focus:outline-brand"
                  placeholder="3"
                />
                <span className="text-[10.5px] text-[var(--text-muted)] mt-0.5 block">
                  Default is 3 days (enter 0 for instant test notification).
                </span>
              </div>

              <div>
                <label className="text-xs font-bold text-[var(--text-muted)] block mb-1">
                  Optional Admin Note:
                </label>
                <textarea
                  value={markSoldNotes}
                  onChange={(e) => setMarkSoldNotes(e.target.value)}
                  placeholder="e.g. Buyer token received, pending final registration..."
                  rows={2}
                  className="w-full p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] text-[var(--text-primary)] text-xs focus:outline-brand"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => setShowMarkSoldModal(false)}
                className="flex-1 py-2 border border-[var(--border)] hover:bg-[var(--bg-muted)] text-[var(--text-primary)] rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleMarkAsSold}
                disabled={isSubmittingAction}
                className="flex-1 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSubmittingAction ? 'Processing...' : 'Mark as Sold'}
              </button>
            </div>
          </div>
        </div>), document.body)
      )}

      {/* ── 07C. CONFIRM SALE STATUS MODAL (REQUIREMENT 15) ── */}
      {showConfirmSaleModal && selectedItem && (
        createPortal((<div className="listing-viewport-overlay fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setShowConfirmSaleModal(false)} />
          <div className="relative w-full max-w-md bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl shadow-2xl p-4 sm:p-5 z-10 space-y-4 animate-in zoom-in-95 duration-200 max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">
                  {confirmSaleAction === 'confirm' ? 'Confirm Property Sale' : 'Sale Not Confirmed'}
                </h3>
                <p className="text-xs text-[var(--text-muted)]">{selectedItem.title} ({selectedItem.id})</p>
              </div>
              <button
                type="button"
                onClick={() => setShowConfirmSaleModal(false)}
                className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {confirmSaleAction === 'confirm' ? (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-900 dark:text-emerald-300">
                  <p className="font-semibold">
                    The property will be marked as officially SOLD and permanently hidden from the mobile app.
                  </p>
                  <p className="mt-1 text-[11px] opacity-90">
                    Buyers will no longer see this property in search feeds or listing collections.
                  </p>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/25 text-blue-900 dark:text-blue-300">
                  <p className="font-semibold">
                    The sale is NOT confirmed. This property will remain ACTIVE and available in the mobile app.
                  </p>
                  <p className="mt-1 text-[11px] opacity-90">
                    The listing will return to active status and continue receiving buyer enquiries.
                  </p>
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-[var(--text-muted)] block mb-1">
                  Optional Remarks / Reason:
                </label>
                <textarea
                  value={confirmSaleNotes}
                  onChange={(e) => setConfirmSaleNotes(e.target.value)}
                  placeholder={confirmSaleAction === 'confirm' ? "Sale deed executed, deal closed." : "Deal did not materialize, listing kept live."}
                  rows={2}
                  className="w-full p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] text-[var(--text-primary)] text-xs focus:outline-brand"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => setShowConfirmSaleModal(false)}
                className="flex-1 py-2 border border-[var(--border)] hover:bg-[var(--bg-muted)] text-[var(--text-primary)] rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleConfirmSale(confirmSaleAction === 'confirm')}
                disabled={isSubmittingAction}
                className={`flex-1 py-2 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 ${
                  confirmSaleAction === 'confirm'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-brand hover:bg-brand/90'
                }`}
              >
                {isSubmittingAction
                  ? 'Processing...'
                  : (confirmSaleAction === 'confirm' ? 'Confirm Sale (Unlist)' : 'Keep Active')}
              </button>
            </div>
          </div>
        </div>), document.body)
      )}

      {/* ── 07D. ADMIN COMMISSION & COMMISSION DISCOUNT APPROVAL MODAL ── */}
      {showCommissionModal && commissionModalTarget && (
        createPortal((<div className="listing-viewport-overlay fixed inset-0 z-[70] flex items-center justify-center p-0 sm:p-4">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity duration-200"
            onClick={() => !isSubmittingAction && setShowCommissionModal(false)}
          />

          <div className="relative w-full min-w-0 max-sm:h-dvh max-sm:max-h-[100dvh] sm:max-w-xl bg-[var(--bg-surface)] sm:border border-[var(--border)] sm:rounded-2xl shadow-2xl z-10 animate-in zoom-in-95 duration-200 sm:max-h-[92dvh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between shrink-0 bg-[var(--bg-surface)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm shrink-0">
                  <BadgePercent size={18} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)] truncate">
                    {isModalApprovalMode ? 'Approve Listing & Configure Commission' : 'Edit Commission & Platform Discount'}
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    {commissionModalTarget.title} • <span className="font-mono">{commissionModalTarget.id}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isSubmittingAction && setShowCommissionModal(false)}
                className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-5 space-y-4 overflow-y-auto custom-scrollbar flex-1 text-xs">
              
              {/* Property Summary Strip */}
              <div className="p-3 rounded-xl bg-[var(--bg-muted)]/50 border border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] text-[var(--text-muted)] block font-medium">Property Price</span>
                  <span className="text-sm sm:text-base font-extrabold text-[var(--text-primary)]">
                    {formatCurrency(computedCommission.price)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-[var(--text-muted)] block font-medium">Category / Type</span>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {commissionModalTarget.category} • {commissionModalTarget.propertyType}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-[var(--text-muted)] block font-medium">Seller Profile</span>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {commissionModalTarget.ownerName} ({commissionModalTarget.ownerRole})
                  </span>
                </div>
              </div>

              {/* ── 🛡️ ZERO-SELLER-IMPACT GUARANTEE BANNER ── */}
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-900 dark:text-emerald-300 flex items-start gap-2.5">
                <ShieldCheck size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <span className="font-bold block text-emerald-800 dark:text-emerald-200">
                    Platform Commission Discount Policy
                  </span>
                  <p className="text-[11px] leading-relaxed opacity-95">
                    <strong>Important:</strong> Any discount specified below is absorbed strictly from <strong>GharMB Admin Commission</strong>. The property seller receives <strong>100% of their listed price ({formatCurrency(computedCommission.price)})</strong> with zero deduction.
                  </p>
                </div>
              </div>

              {/* Builder / Developer Listing Info Badge */}
              {computedCommission.isBuilder && (
                <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/25 text-blue-900 dark:text-blue-300 flex items-start gap-2">
                  <Info size={15} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block text-[11px]">Developer / Builder Listing</span>
                    <p className="text-[10.5px] mt-0.5 opacity-90">
                      Standard policy defaults to 0% platform commission for developer listings. You can keep it 0% or specify an agreed platform commission and discount below.
                    </p>
                  </div>
                </div>
              )}

              {/* ── 1. ADMIN PLATFORM COMMISSION SETTINGS ── */}
                  <div className="p-3.5 rounded-xl bg-[var(--bg-muted)]/30 border border-[var(--border)] space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
                        <Coins size={14} className="text-amber-500" />
                        <span>1. GharMB Platform Commission</span>
                      </div>
                      <span className="text-[11px] font-bold text-brand">
                        Gross: {formatCurrency(computedCommission.grossCommission)}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-medium">
                          Commission Structure:
                        </label>
                        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)]">
                          <button
                            type="button"
                            onClick={() => setCommissionForm((prev) => ({ ...prev, type: 'percentage' }))}
                            className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                              commissionForm.type === 'percentage'
                                ? 'bg-brand text-white shadow-xs'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            Percentage (%)
                          </button>
                          <button
                            type="button"
                            onClick={() => setCommissionForm((prev) => ({ ...prev, type: 'fixed' }))}
                            className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                              commissionForm.type === 'fixed'
                                ? 'bg-brand text-white shadow-xs'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            Fixed (₹)
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-medium">
                          {commissionForm.type === 'percentage' ? 'Commission Rate (%):' : 'Fixed Commission Amount (₹):'}
                        </label>
                        {commissionForm.type === 'percentage' ? (
                          <div className="relative">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="0.1"
                              value={commissionForm.rate}
                              onChange={(e) => setCommissionForm((prev) => ({ ...prev, rate: e.target.value }))}
                              placeholder="2"
                              className="w-full px-3 py-1.5 pr-8 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] text-[var(--text-primary)] text-xs font-bold focus:outline-brand"
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--text-muted)] font-bold">
                              %
                            </span>
                          </div>
                        ) : (
                          <div className="relative">
                            <input
                              type="number"
                              min="0"
                              step="1000"
                              value={commissionForm.fixedAmount}
                              onChange={(e) => setCommissionForm((prev) => ({ ...prev, fixedAmount: e.target.value }))}
                              placeholder="50000"
                              className="w-full px-3 py-1.5 pl-6 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] text-[var(--text-primary)] text-xs font-bold focus:outline-brand"
                            />
                            <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-[var(--text-muted)] font-bold">
                              ₹
                            </span>
                          </div>
                        )}
                        <span className="text-[10px] text-[var(--text-muted)] mt-1 block">
                          Default platform standard is 2%
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* ── 2. COMMISSION DISCOUNT CONFIGURATION ── */}
                  <div className="p-3.5 rounded-xl bg-[var(--bg-muted)]/30 border border-[var(--border)] space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
                        <Percent size={14} className="text-emerald-500" />
                        <span>2. Platform Commission Discount</span>
                      </div>
                      <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                        <span className="text-[11px] font-bold text-[var(--text-muted)]">
                          {commissionForm.discountEnabled ? 'Discount Active' : 'No Discount'}
                        </span>
                        <input
                          type="checkbox"
                          checked={commissionForm.discountEnabled}
                          onChange={(e) => setCommissionForm((prev) => ({ ...prev, discountEnabled: e.target.checked }))}
                          className="sr-only peer"
                        />
                        <div className="w-8 h-4 bg-gray-300 dark:bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3.5 after:transition-all peer-checked:bg-emerald-600 relative"></div>
                      </label>
                    </div>

                    {commissionForm.discountEnabled ? (
                      <div className="space-y-3 pt-1 border-t border-[var(--border)]/60">
                        <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                          Reduce platform commission to create an exclusive buyer incentive without lowering the seller's proceeds.
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-medium">
                              Discount Unit:
                            </label>
                            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)]">
                              <button
                                type="button"
                                onClick={() => setCommissionForm((prev) => ({ ...prev, discountType: 'percentage' }))}
                                className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                  commissionForm.discountType === 'percentage'
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                }`}
                              >
                                % of Commission
                              </button>
                              <button
                                type="button"
                                onClick={() => setCommissionForm((prev) => ({ ...prev, discountType: 'fixed' }))}
                                className={`py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                  commissionForm.discountType === 'fixed'
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                }`}
                              >
                                Fixed (₹)
                              </button>
                            </div>
                          </div>

                          <div>
                            <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-medium">
                              {commissionForm.discountType === 'percentage'
                                ? 'Discount Percentage on Commission:'
                                : 'Discount Amount (₹ from Commission):'}
                            </label>
                            {commissionForm.discountType === 'percentage' ? (
                              <div className="relative">
                                <input
                                  type="number"
                                  min="0"
                                  max="100"
                                  step="1"
                                  value={commissionForm.discountValue}
                                  onChange={(e) => setCommissionForm((prev) => ({ ...prev, discountValue: e.target.value }))}
                                  placeholder="25"
                                  className="w-full px-3 py-1.5 pr-8 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] text-[var(--text-primary)] text-xs font-bold focus:outline-emerald-500"
                                />
                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--text-muted)] font-bold">
                                  %
                                </span>
                              </div>
                            ) : (
                              <div className="relative">
                                <input
                                  type="number"
                                  min="0"
                                  max={computedCommission.grossCommission}
                                  step="500"
                                  value={commissionForm.discountValue}
                                  onChange={(e) => setCommissionForm((prev) => ({ ...prev, discountValue: e.target.value }))}
                                  placeholder="10000"
                                  className="w-full px-3 py-1.5 pl-6 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] text-[var(--text-primary)] text-xs font-bold focus:outline-emerald-500"
                                />
                                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-[var(--text-muted)] font-bold">
                                  ₹
                                </span>
                              </div>
                            )}

                            {/* Preset Buttons for Fast Selection */}
                            {commissionForm.discountType === 'percentage' && (
                              <div className="flex items-center gap-1.5 mt-1.5">
                                {[10, 25, 50, 100].map((preset) => (
                                  <button
                                    key={preset}
                                    type="button"
                                    onClick={() => setCommissionForm((prev) => ({ ...prev, discountValue: preset }))}
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors cursor-pointer ${
                                      Number(commissionForm.discountValue) === preset
                                        ? 'bg-emerald-600 text-white border-emerald-600'
                                        : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-muted)] border-[var(--border)] text-[var(--text-secondary)]'
                                    }`}
                                  >
                                    {preset === 100 ? '100% (Zero Comm)' : `${preset}%`}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Promotion Note / Campaign Reason */}
                        <div>
                          <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-medium">
                            Promotion Reason / Campaign Note (Optional):
                          </label>
                          <input
                            type="text"
                            value={commissionForm.notes}
                            onChange={(e) => setCommissionForm((prev) => ({ ...prev, notes: e.target.value }))}
                            placeholder="e.g., Festive season platform waiver, Prime property promo"
                            className="w-full px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border)] text-[var(--text-primary)] text-xs focus:outline-emerald-500"
                          />
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-[var(--text-muted)] italic">
                        No commission discount configured. Standard platform commission ({formatCurrency(computedCommission.grossCommission)}) will be retained in full upon closing.
                      </p>
                    )}
                  </div>

              {/* ── 3. LIVE FINANCIAL IMPACT BREAKDOWN ── */}
              <div className="p-4 rounded-xl bg-slate-900 text-white shadow-inner space-y-2.5 border border-slate-800">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="font-bold text-[11px] text-white/80 uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles size={13} className="text-amber-400" />
                    Deal Economics & Breakdown
                  </span>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                    Discount on Admin Commission Only
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-[10px] text-white/60 block">Property Price (Seller Payout)</span>
                    <span className="text-sm font-extrabold text-white">
                      {formatCurrency(computedCommission.sellerPayout)}
                    </span>
                    <span className="text-[9.5px] text-emerald-400 block mt-0.5">
                      ✓ 100% Payout Guaranteed
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] text-white/60 block">Gross Admin Commission</span>
                    <span className="text-sm font-extrabold text-white">
                      {formatCurrency(computedCommission.grossCommission)}
                    </span>
                    <span className="text-[9.5px] text-white/50 block mt-0.5">
                      {computedCommission.isBuilder ? '0% Builder Policy' : `${commissionForm.type === 'percentage' ? `${commissionForm.rate}%` : 'Fixed fee'}`}
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] text-white/60 block">Commission Discount Absorbed</span>
                    <span className="text-sm font-extrabold text-amber-300">
                      {computedCommission.discountAmount > 0
                        ? `-${formatCurrency(computedCommission.discountAmount)}`
                        : '₹0'}
                    </span>
                    <span className="text-[9.5px] text-amber-300/80 block mt-0.5">
                      Borne by GharMB Platform
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] text-white/60 block">Net Platform Commission</span>
                    <span className="text-sm font-extrabold text-emerald-400">
                      {formatCurrency(computedCommission.netCommission)}
                    </span>
                    <span className="text-[9.5px] text-emerald-300/80 block mt-0.5">
                      Final platform revenue
                    </span>
                  </div>
                </div>

                {computedCommission.discountAmount > 0 && (
                  <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                    <span className="text-white/70">Effective Deal Price for Buyer:</span>
                    <span className="font-extrabold text-sm text-emerald-300">
                      {formatCurrency(computedCommission.effectiveBuyerPrice)}
                    </span>
                  </div>
                )}
              </div>

            </div>

            {/* Modal Actions Footer */}
            <div className="px-3 sm:px-5 pt-3 pb-[max(.75rem,env(safe-area-inset-bottom))] border-t border-[var(--border)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowCommissionModal(false)}
                disabled={isSubmittingAction}
                className="h-8 px-4 rounded-xl border border-[var(--border)] hover:bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-semibold text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>

              <div className="flex items-center gap-2">
                {/* Option to approve without discount if discount is currently turned on */}
                {isModalApprovalMode && commissionForm.discountEnabled && !computedCommission.isBuilder && (
                  <button
                    type="button"
                    onClick={() => {
                      setCommissionForm((prev) => ({ ...prev, discountEnabled: false }));
                      setTimeout(() => handleSaveCommissionDiscount(true), 50);
                    }}
                    disabled={isSubmittingAction}
                    className="h-8 px-3.5 rounded-xl border border-[var(--border)] hover:bg-[var(--bg-muted)] text-[var(--text-primary)] font-bold text-xs transition-all cursor-pointer"
                  >
                    Approve Without Discount
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleSaveCommissionDiscount(isModalApprovalMode)}
                  disabled={isSubmittingAction}
                  className="h-8 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
                >
                  <Check size={14} strokeWidth={2.5} />
                  <span>
                    {isSubmittingAction
                      ? 'Saving...'
                      : isModalApprovalMode
                      ? 'Confirm Approval & Publish Live'
                      : 'Save Commission Settings'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>), document.body)
      )}

      {/* ── 07E. PROPERTY INVESTMENT SCORE MODAL ── */}
      {showScoreModal && editingScoreItem && (
        createPortal((<div className="listing-viewport-overlay fixed inset-0 z-[70] flex items-center justify-center p-0 sm:p-4">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity duration-200"
            onClick={() => !isSavingScore && setShowScoreModal(false)}
          />

          <div className="relative w-full min-w-0 max-sm:h-dvh max-sm:max-h-[100dvh] sm:max-w-lg bg-[var(--bg-surface)] sm:border border-[var(--border)] sm:rounded-2xl shadow-2xl z-10 animate-in zoom-in-95 duration-200 sm:max-h-[92dvh] flex flex-col overflow-hidden">
            {/* Header */}
            <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between shrink-0 bg-[var(--bg-surface)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-sm shrink-0">
                  <TrendingUp size={18} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)] truncate">
                    Curate Property Investment Score
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    {editingScoreItem.title} • <span className="font-mono">{editingScoreItem.id}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isSavingScore && setShowScoreModal(false)}
                className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-5 space-y-4 overflow-y-auto custom-scrollbar flex-1 text-xs">
              
              {/* Overall Score Highlight Banner */}
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-500/20 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider block">
                    Calculated Overall Investment Score
                  </span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-3xl font-black text-emerald-600 dark:text-emerald-400">
                      {computedOverallScore}
                    </span>
                    <span className="text-xs text-[var(--text-muted)] font-bold">/ 10.0</span>
                  </div>
                  <span className="text-[10px] text-[var(--text-muted)] block mt-0.5">
                    5-factor average rating visible to buyers
                  </span>
                </div>
                <div className="text-right">
                  <span className={`text-xs font-black px-3 py-1 rounded-xl border ${
                    computedOverallScore >= 8.0
                      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                      : computedOverallScore >= 6.5
                      ? 'bg-blue-500/20 text-blue-700 dark:text-blue-300 border-blue-500/30'
                      : computedOverallScore >= 5.0
                      ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/30'
                      : 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/30'
                  }`}>
                    {computedScoreGrade}
                  </span>
                </div>
              </div>

              {/* Quick Preset Buttons */}
              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                <span className="text-[11px] font-bold text-[var(--text-muted)]">Quick Presets:</span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[
                    { label: 'Prime A+ (9.0)', val: 9.0 },
                    { label: 'High Potential (8.2)', val: 8.2 },
                    { label: 'Balanced (7.5)', val: 7.5 },
                    { label: 'Emerging (6.5)', val: 6.5 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        setScoreForm({
                          connectivity: preset.val,
                          rentalPotential: preset.val,
                          growthPotential: preset.val,
                          familyLiving: preset.val,
                          futureDemand: preset.val,
                        })
                      }
                      className="px-2 py-0.5 rounded-lg text-[10.5px] font-bold border border-[var(--border)] bg-[var(--bg-muted)]/50 hover:bg-brand/10 hover:border-brand/30 hover:text-brand transition-colors cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 5 Interactive Parameters */}
              <div className="space-y-3">
                {[
                  {
                    key: 'connectivity',
                    label: 'Connectivity & Transit Access',
                    desc: 'Proximity to metro stations, expressways, arterial roads & railway.',
                  },
                  {
                    key: 'rentalPotential',
                    label: 'Rental Potential & Yield',
                    desc: 'Tenant demand, proximity to business parks, expected rental yield.',
                  },
                  {
                    key: 'growthPotential',
                    label: 'Growth Potential & Appreciation',
                    desc: '3-5 year capital appreciation forecast and land value acceleration.',
                  },
                  {
                    key: 'familyLiving',
                    label: 'Family Living & Livability',
                    desc: 'Proximity to top schools, healthcare, parks, markets & security.',
                  },
                  {
                    key: 'futureDemand',
                    label: 'Future Infrastructure Demand',
                    desc: 'Master-plan development, upcoming SEZs, commercial hubs & transit.',
                  },
                ].map(({ key, label, desc }) => (
                  <div key={key} className="p-3 bg-[var(--bg-muted)]/40 border border-[var(--border)]/70 rounded-xl space-y-2">
                    <div className="flex justify-between items-center">
                      <div>
                        <span className="font-bold text-xs text-[var(--text-primary)]">{label}</span>
                        <span className="text-[10px] text-[var(--text-muted)] block mt-0.5">{desc}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0 ml-2">
                        <input
                          type="number"
                          min="0"
                          max="10"
                          step="0.1"
                          value={scoreForm[key] !== undefined ? scoreForm[key] : ''}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (raw === '') {
                              setScoreForm((prev) => ({ ...prev, [key]: '' }));
                              return;
                            }
                            const parsed = parseFloat(raw);
                            const val = isNaN(parsed) ? 0 : Math.min(10, Math.max(0, Math.round(parsed * 10) / 10));
                            setScoreForm((prev) => ({ ...prev, [key]: val }));
                          }}
                          onBlur={() => {
                            if (scoreForm[key] === '' || isNaN(scoreForm[key])) {
                              setScoreForm((prev) => ({ ...prev, [key]: 0 }));
                            }
                          }}
                          className="w-14 px-1.5 py-1 bg-[var(--bg-surface)] border border-[var(--border)] rounded-lg text-center font-black text-xs text-[var(--text-primary)] focus:outline-none focus:border-amber-500"
                        />
                        <span className="text-[10px] font-bold text-[var(--text-muted)]">/ 10</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="10"
                      step="0.1"
                      value={Number(scoreForm[key]) || 0}
                      onChange={(e) =>
                        setScoreForm((prev) => ({ ...prev, [key]: parseFloat(e.target.value) }))
                      }
                      className="w-full accent-amber-500 cursor-pointer h-1.5 bg-[var(--border)] rounded-lg"
                    />
                  </div>
                ))}
              </div>

            </div>

            {/* Modal Actions Footer */}
            <div className="px-5 py-3.5 border-t border-[var(--border)] bg-[var(--bg-muted)]/30 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowScoreModal(false)}
                disabled={isSavingScore}
                className="h-8 px-4 rounded-xl border border-[var(--border)] hover:bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-semibold text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleSaveScore}
                disabled={isSavingScore}
                className="h-8 px-5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
              >
                <Check size={14} strokeWidth={2.5} />
                <span>{isSavingScore ? 'Saving Score...' : 'Save Investment Score'}</span>
              </button>
            </div>
          </div>
        </div>), document.body)
      )}

      {/* ── 07E. ADMIN EDIT APPROVAL LISTING MODAL ── */}
      {showEditModal && editTargetItem && (
        createPortal((<div className="listing-viewport-overlay fixed inset-0 z-[70] flex items-center justify-center p-0 sm:p-4">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity duration-200"
            onClick={() => !isSavingListing && setShowEditModal(false)}
          />

          <div className="relative w-full min-w-0 max-sm:h-dvh max-sm:max-h-[100dvh] sm:max-w-2xl bg-[var(--bg-surface)] sm:border border-[var(--border)] sm:rounded-2xl shadow-2xl z-10 animate-in zoom-in-95 duration-200 sm:max-h-[92dvh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between shrink-0 bg-[var(--bg-surface)]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-sm shrink-0">
                  <Pencil size={16} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)] truncate">
                    Edit Approval Listing Details
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)] truncate">
                    {editTargetItem.title} • <span className="font-mono">{editTargetItem.id}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isSavingListing && setShowEditModal(false)}
                className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-muted)] transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Navigation Tabs */}
            <div className="flex items-center gap-2 px-5 border-b border-[var(--border)]/70 text-xs font-semibold text-[var(--text-muted)] bg-[var(--bg-muted)]/25 shrink-0 overflow-x-auto no-scrollbar">
              {[
                { id: 'basic', label: 'Basic & Pricing' },
                { id: 'location', label: 'Location' },
                { id: 'specs', label: 'Specs & Features' },
                { id: 'legal', label: 'Legal & Clearances' },
                { id: 'seller', label: 'Seller & Description' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveEditTab(tab.id)}
                  className={`py-2.5 px-2 border-b-2 transition-colors cursor-pointer whitespace-nowrap text-xs ${
                    activeEditTab === tab.id
                      ? 'border-brand text-brand font-bold'
                      : 'border-transparent hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Modal Scrollable Body */}
            <form onSubmit={handleSaveListingEdit} className="p-5 space-y-4 overflow-y-auto custom-scrollbar flex-1 text-xs">
              {/* TAB 1: Basic & Pricing */}
              {activeEditTab === 'basic' && (
                <div className="space-y-3.5">
                  <div>
                    <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                      Listing Title <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={editFormData.title}
                      onChange={(e) => setEditFormData({ ...editFormData, title: e.target.value })}
                      placeholder="e.g. 2 BHK Luxury Apartment in Mira Road"
                      className="w-full h-8 px-3 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-medium"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                        Category
                      </label>
                      <select
                        value={editFormData.category}
                        onChange={(e) => setEditFormData({ ...editFormData, category: e.target.value })}
                        className="w-full h-8 px-2.5 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-medium"
                      >
                        <option value="Residential">Residential</option>
                        <option value="Commercial">Commercial</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                        Listing For
                      </label>
                      <select
                        value={editFormData.listingFor}
                        onChange={(e) => setEditFormData({ ...editFormData, listingFor: e.target.value })}
                        className="w-full h-8 px-2.5 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-medium"
                      >
                        <option value="Sale">Sale</option>
                        <option value="Rent">Rent</option>
                        <option value="Lease">Lease</option>
                        <option value="PG">PG</option>
                        <option value="Resale">Resale</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                        Property Type
                      </label>
                      <input
                        type="text"
                        value={editFormData.propertyType}
                        onChange={(e) => setEditFormData({ ...editFormData, propertyType: e.target.value })}
                        placeholder="Apartment, Villa, Shop..."
                        className="w-full h-8 px-3 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-medium"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                        Price (₹) <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        required
                        value={editFormData.price}
                        onChange={(e) => setEditFormData({ ...editFormData, price: e.target.value })}
                        placeholder="e.g. 5000000"
                        className="w-full h-8 px-3 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-mono font-semibold"
                      />
                      {Number(editFormData.price) > 0 && (
                        <span className="text-[10px] text-[var(--text-muted)] mt-1 block">
                          Preview: {formatCurrency(Number(editFormData.price))}
                        </span>
                      )}
                    </div>

                    <div>
                      <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                        Expected Possession Date
                      </label>
                      <input
                        type="text"
                        value={editFormData.possessionDate}
                        onChange={(e) => setEditFormData({ ...editFormData, possessionDate: e.target.value })}
                        placeholder="e.g. Ready to Move, Dec 2026, Immediate"
                        className="w-full h-8 px-3 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-medium"
                      />
                    </div>
                  </div>

                  {editFormData.listingFor !== 'Sale' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-[var(--bg-muted)]/40 border border-[var(--border)]">
                      <div>
                        <label className="text-[10.5px] text-[var(--text-muted)] block mb-1 font-medium">
                          Security Deposit (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={editFormData.securityDeposit}
                          onChange={(e) => setEditFormData({ ...editFormData, securityDeposit: e.target.value })}
                          className="w-full h-7 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[10.5px] text-[var(--text-muted)] block mb-1 font-medium">
                          Maintenance (₹/mo)
                        </label>
                        <input
                          type="number"
                          min="0"
                          value={editFormData.maintenanceCharges}
                          onChange={(e) => setEditFormData({ ...editFormData, maintenanceCharges: e.target.value })}
                          className="w-full h-7 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[10.5px] text-[var(--text-muted)] block mb-1 font-medium">
                          Available From
                        </label>
                        <input
                          type="text"
                          value={editFormData.availableFrom}
                          onChange={(e) => setEditFormData({ ...editFormData, availableFrom: e.target.value })}
                          placeholder="Immediate, 15 Days..."
                          className="w-full h-7 px-2.5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: Location */}
              {activeEditTab === 'location' && (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                        Locality / Area <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={editFormData.locality}
                        onChange={(e) => setEditFormData({ ...editFormData, locality: e.target.value })}
                        placeholder="e.g. Mira Road East, Sector 57"
                        className="w-full h-8 px-3 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-medium"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                        City <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={editFormData.city}
                        onChange={(e) => setEditFormData({ ...editFormData, city: e.target.value })}
                        placeholder="e.g. Mumbai, Gurugram, Agra"
                        className="w-full h-8 px-3 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-medium"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                      Full Address
                    </label>
                    <textarea
                      rows={2}
                      value={editFormData.fullAddress}
                      onChange={(e) => setEditFormData({ ...editFormData, fullAddress: e.target.value })}
                      placeholder="Street address, building number, landmark..."
                      className="w-full p-2.5 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand custom-scrollbar leading-relaxed"
                    />
                  </div>

                  <div className="w-full sm:w-1/2">
                    <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                      Pincode
                    </label>
                    <input
                      type="text"
                      value={editFormData.pincode}
                      onChange={(e) => setEditFormData({ ...editFormData, pincode: e.target.value })}
                      placeholder="e.g. 401107"
                      className="w-full h-8 px-3 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-mono font-medium"
                    />
                  </div>
                </div>
              )}

              {/* TAB 3: Specs & Features */}
              {activeEditTab === 'specs' && (
                <div className="space-y-3.5">
                  {isDeveloperOrBhkListing(editTargetItem) ? (
                    renderProjectBhkEditor(editFormData, setEditFormData)
                  ) : (
                    <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                        Bedrooms / BHK
                      </label>
                      <input
                        type="text"
                        value={editFormData.bedrooms}
                        onChange={(e) => setEditFormData({ ...editFormData, bedrooms: e.target.value })}
                        placeholder="e.g. 2 or 3"
                        className="w-full h-8 px-3 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-medium"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                        Bathrooms
                      </label>
                      <input
                        type="text"
                        value={editFormData.bathrooms}
                        onChange={(e) => setEditFormData({ ...editFormData, bathrooms: e.target.value })}
                        placeholder="e.g. 2"
                        className="w-full h-8 px-3 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-medium"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                        Carpet Area (sqft)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={editFormData.carpetArea}
                        onChange={(e) => setEditFormData({ ...editFormData, carpetArea: e.target.value })}
                        placeholder="e.g. 650"
                        className="w-full h-8 px-3 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-mono font-medium"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                        Built-up (sqft)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={editFormData.builtUpArea}
                        onChange={(e) => setEditFormData({ ...editFormData, builtUpArea: e.target.value })}
                        placeholder="e.g. 850"
                        className="w-full h-8 px-3 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-mono font-medium"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                        Floor No
                      </label>
                      <input
                        type="text"
                        value={editFormData.floorNo}
                        onChange={(e) => setEditFormData({ ...editFormData, floorNo: e.target.value })}
                        placeholder="e.g. 4"
                        className="w-full h-8 px-3 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-medium"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                        Total Floors
                      </label>
                      <input
                        type="text"
                        value={editFormData.totalFloors}
                        onChange={(e) => setEditFormData({ ...editFormData, totalFloors: e.target.value })}
                        placeholder="e.g. 14"
                        className="w-full h-8 px-3 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-medium"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                        Furnishing
                      </label>
                      <select
                        value={editFormData.furnishing}
                        onChange={(e) => setEditFormData({ ...editFormData, furnishing: e.target.value })}
                        className="w-full h-8 px-2.5 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-medium"
                      >
                        <option value="Unfurnished">Unfurnished</option>
                        <option value="Semi-furnished">Semi-furnished</option>
                        <option value="Fully-furnished">Fully-furnished</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                        Facing
                      </label>
                      <select
                        value={editFormData.facingDirection}
                        onChange={(e) => setEditFormData({ ...editFormData, facingDirection: e.target.value })}
                        className="w-full h-8 px-2.5 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-medium"
                      >
                        <option value="">Select Direction</option>
                        <option value="East">East</option>
                        <option value="West">West</option>
                        <option value="North">North</option>
                        <option value="South">South</option>
                        <option value="North-East">North-East</option>
                        <option value="North-West">North-West</option>
                        <option value="South-East">South-East</option>
                        <option value="South-West">South-West</option>
                      </select>
                    </div>
                  </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                          Parking
                        </label>
                        <input
                          type="text"
                          value={editFormData.parking}
                          onChange={(e) => setEditFormData({ ...editFormData, parking: e.target.value })}
                          placeholder="e.g. 1 Covered, Open"
                          className="w-full h-8 px-3 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-medium"
                        />
                      </div>
                    </div>
                    </>
                  )}

                  <div>
                    <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                      Amenities (comma separated)
                    </label>
                    <input
                      type="text"
                      value={editFormData.amenities}
                      onChange={(e) => setEditFormData({ ...editFormData, amenities: e.target.value })}
                      placeholder="Gym, Swimming Pool, Lift, Security, Club House"
                      className="w-full h-8 px-3 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-medium"
                    />
                  </div>
                </div>
              )}

              {/* TAB 4: Legal & Clearances */}
              {activeEditTab === 'legal' && (
                <div className="space-y-4">
                  <div>
                    <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                      RERA Registration Number
                    </label>
                    <input
                      type="text"
                      value={editFormData.reraNumber}
                      onChange={(e) => setEditFormData({ ...editFormData, reraNumber: e.target.value })}
                      placeholder="e.g. P51800012345 or NA"
                      className="w-full h-8 px-3 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-mono font-medium"
                    />
                  </div>

                  <div className="p-3.5 rounded-xl bg-[var(--bg-muted)]/30 border border-[var(--border)] space-y-3">
                    <span className="text-xs font-bold text-[var(--text-primary)] block">
                      Statutory Approvals & Compliance
                    </span>

                    <label className="flex items-center gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={editFormData.ocReceived}
                        onChange={(e) => setEditFormData({ ...editFormData, ocReceived: e.target.checked })}
                        className="w-4 h-4 rounded text-brand focus:ring-brand accent-brand cursor-pointer"
                      />
                      <div>
                        <span className="text-xs font-semibold text-[var(--text-primary)] block">
                          Occupancy Certificate (OC) Received
                        </span>
                        <span className="text-[10.5px] text-[var(--text-muted)]">
                          Specifies that local municipal authority has cleared the unit for lawful residence.
                        </span>
                      </div>
                    </label>

                    <label className="flex items-center gap-2.5 cursor-pointer select-none pt-2 border-t border-[var(--border)]/60">
                      <input
                        type="checkbox"
                        checked={editFormData.ccReceived}
                        onChange={(e) => setEditFormData({ ...editFormData, ccReceived: e.target.checked })}
                        className="w-4 h-4 rounded text-brand focus:ring-brand accent-brand cursor-pointer"
                      />
                      <div>
                        <span className="text-xs font-semibold text-[var(--text-primary)] block">
                          Completion Certificate (CC) Received
                        </span>
                        <span className="text-[10.5px] text-[var(--text-muted)]">
                          Certifies entire structural build conforms to approved architectural blueprint.
                        </span>
                      </div>
                    </label>

                    <label className="flex items-center gap-2.5 cursor-pointer select-none pt-2 border-t border-[var(--border)]/60">
                      <input
                        type="checkbox"
                        checked={Boolean(editFormData.keyHandover)}
                        onChange={(e) => setEditFormData({ ...editFormData, keyHandover: e.target.checked })}
                        className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-600 accent-emerald-600 cursor-pointer"
                      />
                      <div>
                        <span className="text-xs font-semibold text-[var(--text-primary)] block">
                          Ready for Key Handover
                        </span>
                        <span className="text-[10.5px] text-[var(--text-muted)]">
                          Marks property as ready for immediate physical key handover.
                        </span>
                      </div>
                    </label>
                  </div>

                  {renderEditableVerificationDocs(editFormData, setEditFormData, editTargetItem?.itemType === 'project')}
                </div>
              )}

              {/* TAB 5: Seller & Description */}
              {activeEditTab === 'seller' && (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                        Seller / Owner Name
                      </label>
                      <input
                        type="text"
                        value={editFormData.ownerName}
                        onChange={(e) => setEditFormData({ ...editFormData, ownerName: e.target.value })}
                        placeholder="Owner or Company Name"
                        className="w-full h-8 px-3 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-medium"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                        Seller Role / Listed As
                      </label>
                      <select
                        value={editFormData.listingAs}
                        onChange={(e) => setEditFormData({ ...editFormData, listingAs: e.target.value })}
                        className="w-full h-8 px-2.5 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-medium"
                      >
                        <option value="Owner">Owner</option>
                        <option value="Agent / Broker">Agent / Broker</option>
                        <option value="Developer / Builder">Developer / Builder</option>
                        <option value="Builder">Builder</option>
                        <option value="Agent">Agent</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                        Contact Phone
                      </label>
                      <input
                        type="text"
                        value={editFormData.ownerPhone}
                        onChange={(e) => setEditFormData({ ...editFormData, ownerPhone: e.target.value })}
                        placeholder="+91..."
                        className="w-full h-8 px-3 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-mono font-medium"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                        Contact Email
                      </label>
                      <input
                        type="email"
                        value={editFormData.ownerEmail}
                        onChange={(e) => setEditFormData({ ...editFormData, ownerEmail: e.target.value })}
                        placeholder="seller@example.com"
                        className="w-full h-8 px-3 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand font-medium"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] text-[var(--text-muted)] block mb-1 font-semibold">
                      Property Description
                    </label>
                    <textarea
                      rows={4}
                      value={editFormData.description}
                      onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                      placeholder="Detailed overview of the listing, features, highlights..."
                      className="w-full p-2.5 rounded-lg bg-[var(--bg-muted)] border border-[var(--border)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand custom-scrollbar leading-relaxed"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] text-[var(--text-muted)] font-semibold flex items-center gap-1.5">
                        <span>User Note for Admin (Optional & Private)</span>
                        <span className="px-1.5 py-0.5 rounded text-[9px] bg-amber-500/15 text-amber-500 font-semibold border border-amber-500/20">Admin Only</span>
                      </label>
                      <span className="text-[10px] text-[var(--text-muted)]">
                        {(editFormData.adminNote || '').length} characters
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      value={editFormData.adminNote || ''}
                      onChange={(e) => setEditFormData({ ...editFormData, adminNote: e.target.value })}
                      placeholder="Private note from user or admin audit remarks (only visible to admin, hidden from all other users)..."
                      className="w-full p-2.5 rounded-lg bg-[var(--bg-muted)] border border-amber-500/30 text-xs text-[var(--text-primary)] focus:outline-none focus:border-brand custom-scrollbar leading-relaxed"
                    />
                  </div>
                </div>
              )}
            </form>

            {/* Modal Actions Footer */}
            <div className="px-5 py-3.5 border-t border-[var(--border)] bg-[var(--bg-muted)]/30 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                disabled={isSavingListing}
                className="h-8 px-4 rounded-xl border border-[var(--border)] hover:bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-semibold text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleSaveListingEdit}
                disabled={isSavingListing}
                className="h-8 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 disabled:opacity-50"
              >
                <Check size={14} strokeWidth={2.5} />
                <span>{isSavingListing ? 'Saving Changes...' : 'Save & Update Listing'}</span>
              </button>
            </div>
          </div>
        </div>), document.body)
      )}

      {/* ── 08. FULLSCREEN LIGHTBOX ── */}
      {lightboxOpen && selectedItem && (
        createPortal((<div className="listing-viewport-overlay fixed inset-0 z-[85] bg-black/95 flex flex-col justify-between p-4 select-none">
          <div className="flex items-center justify-between text-white shrink-0">
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono font-bold bg-white/10 px-2.5 py-1 rounded-md">
                {activeLightboxIndex + 1} / {selectedItem.gallery?.length || 1}
              </span>
              {selectedItem.gallery?.[activeLightboxIndex]?.type === 'video' && (
                <span className="text-[11px] font-bold text-amber-400 bg-amber-400/10 border border-amber-400/20 px-2.5 py-1 rounded-full flex items-center gap-1.5">
                  <Film size={12} /> Video Walkthrough
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {selectedItem.gallery?.[activeLightboxIndex]?.url && (
                <>
                  <a
                    href={selectedItem.gallery[activeLightboxIndex].url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 text-xs font-bold text-white bg-white/10 hover:bg-white/20 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
                    title="Open in new browser tab / player"
                  >
                    <span>Open in New Tab</span>
                    <ExternalLink size={13} />
                  </a>
                  <a
                    href={selectedItem.gallery[activeLightboxIndex].url}
                    download
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 text-white/80 hover:text-white rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
                    title="Download Media File"
                  >
                    <Download size={18} />
                  </a>
                </>
              )}
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                className="p-2 text-white/70 hover:text-white rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center relative min-h-0 my-2">
            {selectedItem.gallery?.[activeLightboxIndex]?.type === 'video' ? (
              <div className="w-full max-w-4xl max-h-[75vh] flex flex-col items-center justify-center">
                <video
                  key={selectedItem.gallery[activeLightboxIndex].url}
                  src={selectedItem.gallery[activeLightboxIndex].url}
                  controls
                  autoPlay
                  playsInline
                  preload="auto"
                  className="w-full max-h-[68vh] object-contain rounded-2xl bg-black/90 shadow-2xl border border-white/10"
                />
                <div className="mt-2.5 px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-[11px] text-white/80 flex items-center gap-2 text-center max-w-xl">
                  <Info size={14} className="text-amber-400 shrink-0" />
                  <span>
                    Mobile video playback: If video visual is dark due to mobile HEVC/H.265 codec, click <strong>Open in New Tab</strong> to view with full visuals.
                  </span>
                </div>
              </div>
            ) : (
              <img
                src={selectedItem.gallery?.[activeLightboxIndex]?.url}
                alt="Preview"
                className="max-h-[80vh] max-w-[90vw] object-contain rounded-xl shadow-2xl"
              />
            )}

            {selectedItem.gallery?.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveLightboxIndex(prev => (prev > 0 ? prev - 1 : selectedItem.gallery.length - 1))}
                  className="absolute left-4 p-3 rounded-full bg-black/50 hover:bg-black/80 text-white transition-colors cursor-pointer"
                >
                  <ChevronLeft size={20} />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveLightboxIndex(prev => (prev < selectedItem.gallery.length - 1 ? prev + 1 : 0))}
                  className="absolute right-4 p-3 rounded-full bg-black/50 hover:bg-black/80 text-white transition-colors cursor-pointer"
                >
                  <ChevronRight size={20} />
                </button>
              </>
            )}
          </div>

          <div className="text-center text-white/70 text-xs shrink-0">
            Press Esc to close • Use Left / Right arrow keys to navigate
          </div>
        </div>), document.body)
      )}
    </div>
  );
}
