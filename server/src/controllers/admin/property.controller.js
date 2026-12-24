/**
 * Admin Property Controller
 * Provides listing review and verification workflows for administrators.
 */

const mongoose = require('mongoose');
const Property = require('../../models/property.model');
const User = require('../../models/user.model');
const TokenRequest = require('../../models/token-request.model');
const VisitRequest = require('../../models/visit-request.model');
const PropertyEnquiry = require('../../models/property-enquiry.model');
const Favorite = require('../../models/favorite.model');
const Notification = require('../../models/notification.model');
const { resolveCoordinatesAsync } = require('../../utils/geocoder.helper');
const firebaseStorageService = require('../../services/firebaseStorage.service');

const resolvePropertyMediaUrl = async (req, file, folder = 'properties') => {
  if (firebaseStorageService.isConfigured()) {
    try {
      const url = await firebaseStorageService.resolveFileUrl(req, file, folder);
      if (url) return url;
    } catch (_) {}
  }
  const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.get('host') || 'localhost:5001';
  const filename = file.filename || file;
  return `${protocol}://${host}/uploads/${filename}`;
};

/**
 * Normalizes possession date to Month & Year only (e.g. "June 2028", "Dec 2026")
 * or standard milestone terms like "Ready to Move", "Immediate".
 * Prevents calendar day numbers (e.g., converts "30 June 2028" or "2028-06-30" -> "June 2028").
 */
const normalizePossessionDate = (val) => {
  if (!val || typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed) return '';

  // Standard milestone terms
  if (/^(ready\s*to\s*move|immediate|under\s*construction)$/i.test(trimmed)) {
    return trimmed;
  }

  // Matches YYYY-MM from month pickers
  const yyyyMmMatch = trimmed.match(/^(\d{4})-(\d{1,2})$/);
  if (yyyyMmMatch) {
    const year = parseInt(yyyyMmMatch[1], 10);
    const month = parseInt(yyyyMmMatch[2], 10);
    const d = new Date(year, month - 1, 1);
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    }
  }

  // Matches dates with days like "30 June 2028", "June 30, 2028", "2028-06-30", "30-06-2028"
  const parsed = new Date(trimmed);
  if (!isNaN(parsed.getTime()) && parsed.getFullYear() > 1900 && parsed.getFullYear() < 2200) {
    const hasSpecificDay = /\b\d{1,2}\s+[A-Za-z]+\s+\d{4}\b|\b[A-Za-z]+\s+\d{1,2},?\s+\d{4}\b|\b\d{4}-\d{2}-\d{2}\b|\b\d{2}[-/]\d{2}[-/]\d{4}\b/.test(trimmed);
    if (hasSpecificDay) {
      return parsed.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    }
  }

  return trimmed;
};

// @desc    Get all properties (with category, status, approvalStatus, search filters)
// @route   GET /api/admin/properties
// @access  Private (Admin only)
exports.getAllProperties = async (req, res, next) => {
  try {
    const { category, listingFor, approvalStatus, search, owner, keyHandover, saleStatus, isSold } = req.query;
    const filter = {};

    // Ensure only properties belonging to existing registered users are returned
    const validUserIds = await User.distinct('_id');
    if (owner) {
      filter.owner = owner;
    } else {
      filter.owner = { $in: validUserIds };
    }

    if (category) filter.category = category;
    if (listingFor) filter.listingFor = listingFor;
    if (approvalStatus) filter.approvalStatus = approvalStatus;
    if (saleStatus) filter.saleStatus = saleStatus;
    if (isSold !== undefined) {
      filter.isSold = isSold === 'true' || isSold === true;
    }
    if (owner) filter.owner = owner;
    if (keyHandover !== undefined) {
      filter.keyHandover = keyHandover === 'true' || keyHandover === true;
    }

    if (search) {
      const searchRegex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { title: searchRegex },
        { city: searchRegex },
        { locality: searchRegex },
        { submissionId: searchRegex },
        { propertyType: searchRegex },
        { listingAs: searchRegex },
      ];
    }

    const pageNum = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limitNum = Math.max(1, Math.min(5000, parseInt(req.query.limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const [properties, total] = await Promise.all([
      Property.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .populate('owner', 'name email phone role isVerified companyName reraNumber builderVerificationStatus agentVerificationStatus'),
      Property.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limitNum) || 1;

    const enrichedProperties = properties.map((p) => {
      const obj = p.toObject ? p.toObject({ virtuals: true }) : { ...p };
      const ownerObj = (obj.owner && typeof obj.owner === 'object') ? obj.owner : {};
      const ownerRole = (ownerObj.role || 'owner').toLowerCase();
      const rawListing = (obj.listingAs || '').toLowerCase();
      const rawUserRole = (obj.userRole || '').toLowerCase();

      let effectiveRole = 'owner';
      let effectivePostedByRole = 'Owner';
      let effectiveListingAs = 'Owner';

      if (rawListing.includes('builder') || rawListing.includes('developer') || rawUserRole === 'builder' || ownerRole === 'builder') {
        effectiveRole = 'builder';
        effectivePostedByRole = 'Builder';
        effectiveListingAs = 'Developer / Builder';
      } else if (rawListing.includes('agent') || rawListing.includes('broker') || rawUserRole === 'agent' || ownerRole === 'agent') {
        effectiveRole = 'agent';
        effectivePostedByRole = 'Agent';
        effectiveListingAs = 'Agent / Broker';
      } else {
        effectiveRole = 'owner';
        effectivePostedByRole = 'Owner';
        effectiveListingAs = 'Owner';
      }

      const roleTitle =
        effectiveRole === 'builder'
          ? 'Builder Profile'
          : effectiveRole === 'agent'
          ? 'Agent Profile'
          : 'Owner Profile';

      const isOwnerVerified = Boolean(
        ownerObj.isVerified ||
        ownerObj.builderVerificationStatus === 'approved' ||
        ownerObj.agentVerificationStatus === 'approved'
      );

      const postedBy = {
        id: ownerObj._id || ownerObj.id || null,
        _id: ownerObj._id || ownerObj.id || null,
        name: ownerObj.name || '',
        phone: ownerObj.phone || '',
        email: ownerObj.email || '',
        role: effectiveRole,
        roleTitle,
        isVerified: isOwnerVerified,
        verificationBadge: isOwnerVerified ? 'Verified' : 'Unverified',
        companyName: ownerObj.companyName || '',
        reraNumber: ownerObj.reraNumber || '',
      };

      const isVideoCheck = (url) => {
        if (!url || typeof url !== 'string') return false;
        try {
          const decoded = decodeURIComponent(url).toLowerCase();
          const cleanPath = decoded.split('?')[0];
          return (
            /\.(mp4|webm|mov|m4v|mkv|avi|3gp)$/i.test(cleanPath) ||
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

      const rawImages = Array.isArray(obj.images) ? obj.images : (Array.isArray(obj.photos) ? obj.photos : []);
      const rawVideos = Array.isArray(obj.videos) ? obj.videos : (Array.isArray(obj.propertyVideos) ? obj.propertyVideos : []);

      const pureImages = [];
      const pureVideos = [];

      for (const item of [...rawImages, ...rawVideos]) {
        if (typeof item !== 'string' || !item.trim()) continue;
        const trimmed = item.trim();
        if (isVideoCheck(trimmed)) {
          if (!pureVideos.includes(trimmed)) pureVideos.push(trimmed);
        } else {
          if (!pureImages.includes(trimmed)) pureImages.push(trimmed);
        }
      }

      return {
        ...obj,
        id: obj._id,
        listingAs: effectiveListingAs,
        userRole: effectiveRole,
        role: effectiveRole,
        roleTitle,
        postedByRole: effectivePostedByRole,
        listedBy: effectivePostedByRole,
        sellerRole: effectivePostedByRole,
        ownerRole: effectiveRole,
        companyName: ownerObj.companyName || '',
        reraNumber: ownerObj.reraNumber || '',
        possessionDate: normalizePossessionDate(obj.possessionDate),
        postedBy,
        adminCommission: obj.adminCommission || { type: 'percentage', rate: 2, amount: Math.round((Number(obj.price || 0) * 2) / 100) },
        commissionDiscount: obj.commissionDiscount || {
          enabled: false,
          discountType: 'percentage',
          discountValue: 0,
          discountAmount: 0,
          netCommission: obj.adminCommission?.amount || Math.round((Number(obj.price || 0) * 2) / 100),
          discountOnCommissionOnly: true,
          notes: '',
        },
        investmentScore: obj.investmentScore && obj.investmentScore.metrics ? obj.investmentScore : {
          overall: Number(obj.investmentScore?.overall) || 0,
          grade: obj.investmentScore?.grade || 'Not Rated',
          metrics: {
            connectivity: Number(obj.investmentScore?.metrics?.connectivity) || 0,
            rentalPotential: Number(obj.investmentScore?.metrics?.rentalPotential) || 0,
            growthPotential: Number(obj.investmentScore?.metrics?.growthPotential) || 0,
            familyLiving: Number(obj.investmentScore?.metrics?.familyLiving) || 0,
            futureDemand: Number(obj.investmentScore?.metrics?.futureDemand) || 0,
          },
        },
        images: pureImages,
        photos: pureImages,
        videos: pureVideos,
        propertyVideos: pureVideos,
        video: pureVideos[0] || null,
        videoUrl: pureVideos[0] || null,
        hasVideo: pureVideos.length > 0,
        videoCount: pureVideos.length,
        gallery: [
          ...pureImages.map((u) => ({ url: u, type: 'image' })),
          ...pureVideos.map((u) => ({ url: u, type: 'video' })),
        ],
        // Sale status properties for admin moderation
        isSold: Boolean(obj.isSold),
        saleStatus: obj.saleStatus || 'available',
        soldMarkedAt: obj.soldMarkedAt || null,
        saleConfirmationDueDate: obj.saleConfirmationDueDate || null,
        saleNotificationSent: Boolean(obj.saleNotificationSent),
        saleConfirmedAt: obj.saleConfirmedAt || null,
        isPendingSaleConfirmation: obj.saleStatus === 'marked_as_sold',
        saleNotes: obj.saleNotes || '',
        // Multiple BHK configurations (BHK, custom Price, Carpet Area, and Floor Plan Image/PDF)
        bhkConfigurations: Array.isArray(obj.bhkConfigurations)
          ? obj.bhkConfigurations.map((b) => {
              const plan = b.planImage || b.planImageUrl || b.floorPlan || b.floorPlanUrl || b.pdfUrl || b.planPdf || null;
              const basePrice = Number(b.price || b.minPrice) || 0;
              return {
                bhk: b.bhk || b.bhkType || '',
                bhkType: b.bhk || b.bhkType || '',
                price: basePrice,
                minPrice: Number(b.minPrice || basePrice) || 0,
                maxPrice: Number(b.maxPrice || b.minPrice || basePrice) || 0,
                priceRangeText: b.priceRangeText || '',
                availableUnits: Number(b.availableUnits) || 0,
                carpetArea: b.carpetArea !== undefined && b.carpetArea !== null && !isNaN(Number(b.carpetArea)) ? Number(b.carpetArea) : null,
                planImage: plan,
                floorPlan: plan,
                floorPlanUrl: plan,
              };
            })
          : [],
        hasMultipleBhk: Array.isArray(obj.bhkConfigurations) && obj.bhkConfigurations.length > 0,
      };
    });

    res.status(200).json({
      status: 'success',
      results: enrichedProperties.length,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages,
      hasMore: pageNum < totalPages,
      data: {
        properties: enrichedProperties,
      },
    });
  } catch (error) {
    next(error);
  }
};

// Helper to calculate and normalize Admin Commission & Commission-Absorbed Discount
const calculateCommissionAndDiscount = (price, rawCommission, rawDiscount, isBuilder = false) => {
  const hasCustomCommission =
    Boolean(rawCommission && (Number(rawCommission.rate) > 0 || Number(rawCommission.amount) > 0)) ||
    Boolean(rawDiscount && (rawDiscount.enabled === true || rawDiscount.enabled === 'true'));

  // DEVELOPER RULE: Default commission is 0% for builder listings UNLESS explicitly configured by admin
  if (isBuilder && !hasCustomCommission) {
    return {
      adminCommission: {
        type: 'percentage',
        rate: 0,
        amount: 0,
      },
      commissionDiscount: {
        enabled: false,
        discountType: 'percentage',
        discountValue: 0,
        discountAmount: 0,
        netCommission: 0,
        discountOnCommissionOnly: true,
        appliedAt: undefined,
        notes: 'Developer / Builder listings carry 0% platform commission.',
      },
    };
  }

  const propPrice = Number(price) || 0;

  // Commission calculation
  const cType = rawCommission?.type === 'fixed' ? 'fixed' : 'percentage';
  const cRate = cType === 'percentage' ? (Number(rawCommission?.rate) >= 0 ? Number(rawCommission.rate) : 2) : 0;
  const cAmount = cType === 'percentage' ? Math.round((propPrice * cRate) / 100) : Math.round(Number(rawCommission?.amount || 0));

  const adminCommission = {
    type: cType,
    rate: cRate,
    amount: cAmount,
  };

  // Discount calculation (strictly deducted from Admin Commission, seller payout is never reduced)
  const isEnabled = Boolean(rawDiscount?.enabled);
  const dType = rawDiscount?.discountType === 'fixed' ? 'fixed' : 'percentage';
  const dVal = Number(rawDiscount?.discountValue) || 0;
  let dAmount = 0;

  if (isEnabled && dVal > 0) {
    if (dType === 'percentage') {
      dAmount = Math.round((cAmount * Math.min(100, Math.max(0, dVal))) / 100);
    } else {
      dAmount = Math.round(Math.min(cAmount, Math.max(0, dVal)));
    }
  }

  const commissionDiscount = {
    enabled: isEnabled,
    discountType: dType,
    discountValue: dVal,
    discountAmount: dAmount,
    netCommission: Math.max(0, cAmount - dAmount),
    discountOnCommissionOnly: true,
    appliedAt: isEnabled ? new Date() : undefined,
    notes: (rawDiscount?.notes || '').trim(),
  };

  return { adminCommission, commissionDiscount };
};

// @desc    Review and update property approval status (approve / reject)
// @route   PATCH /api/admin/properties/:id/status
// @access  Private (Admin only)
exports.updatePropertyStatus = async (req, res, next) => {
  try {
    const rawStatus = req.body.approvalStatus || req.body.status;
    const rejectionReason = req.body.rejectionReason || req.body.rejectReason;

    if (!rawStatus || !['approved', 'rejected', 'pending'].includes(rawStatus)) {
      return res.status(400).json({
        status: 'fail',
        message: 'Valid approvalStatus or status (approved, rejected, pending) is required.',
      });
    }

    const existingProp = await Property.findById(req.params.id);
    if (!existingProp) {
      return res.status(404).json({
        status: 'fail',
        message: 'No property found with that ID.',
      });
    }

    const updateData = {
      approvalStatus: rawStatus,
      isLive: rawStatus === 'approved',
    };

    if (rawStatus === 'rejected' && rejectionReason) {
      updateData.rejectionReason = rejectionReason;
    } else if (rawStatus === 'approved') {
      updateData.rejectionReason = undefined;

      // Handle Admin Commission & Commission-Absorbed Discount configured at verification
      if (req.body.adminCommission !== undefined || req.body.commissionDiscount !== undefined) {
        const isBuilder =
          existingProp.userRole === 'builder' ||
          existingProp.postedByRole === 'Builder' ||
          (existingProp.listingAs || '').toLowerCase().includes('builder') ||
          (existingProp.listingAs || '').toLowerCase().includes('developer');

        const { adminCommission, commissionDiscount } = calculateCommissionAndDiscount(
          existingProp.price,
          req.body.adminCommission || existingProp.adminCommission,
          req.body.commissionDiscount || existingProp.commissionDiscount,
          isBuilder
        );
        updateData.adminCommission = adminCommission;
        updateData.commissionDiscount = commissionDiscount;
      }
    }

    const property = await Property.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true,
    }).populate('owner', 'name email phone');

    if (!property) {
      return res.status(404).json({
        status: 'fail',
        message: 'No property found with that ID.',
      });
    }

    // Send notification to the property owner / agent / developer
    try {
      const Notification = require('../../models/notification.model');
      if (rawStatus === 'approved') {
        await Notification.create({
          recipient: property.owner._id,
          title: 'Property Listing Approved & Live! 🏡',
          message: `Your property listing "${property.title}" (${property.submissionId || ''}) has been verified and approved by admin. It is now live for all buyers/tenants.`,
          type: 'verification',
          metadata: {
            propertyId: property._id,
          },
          isRead: false,
        });

        // Ensure refer & earn reward is credited for first verified listing
        try {
          const { processFirstListingReferralReward } = require('../../utils/referralCode.helper');
          await processFirstListingReferralReward(property.owner._id, property._id, property.title);
        } catch (refErr) {
          console.warn('⚠️ [Admin Property Approval Referral Reward Notice]:', refErr.message);
        }
      } else if (rawStatus === 'rejected') {
        await Notification.create({
          recipient: property.owner._id,
          title: 'Property Listing Review Update',
          message: `Your property listing "${property.title}" was not approved. Reason: ${rejectionReason || 'Please review property details/documents and re-submit.'}`,
          type: 'verification',
          isRead: false,
        });
      }
    } catch (notifErr) {
      console.error('Error creating user notification for property moderation:', notifErr);
    }

    res.status(200).json({
      status: 'success',
      message: `Property listing approval status updated to ${rawStatus}.`,
      data: {
        property,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle property featured tier status
// @route   PATCH /api/admin/properties/:id/featured
// @access  Private (Admin only)
exports.toggleFeatured = async (req, res, next) => {
  try {
    const { listingTier } = req.body;

    const property = await Property.findByIdAndUpdate(
      req.params.id,
      { listingTier: listingTier || 'Featured' },
      { new: true }
    );

    if (!property) {
      return res.status(404).json({
        status: 'fail',
        message: 'No property found with that ID.',
      });
    }

    res.status(200).json({
      status: 'success',
      message: `Property listing tier updated to ${property.listingTier}.`,
      data: {
        property,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Remove/delete property listing from platform
// @route   DELETE /api/admin/properties/:id
// @access  Private (Admin only)
exports.deleteProperty = async (req, res, next) => {
  try {
    const property = await Property.findByIdAndDelete(req.params.id);

    if (!property) {
      return res.status(404).json({
        status: 'fail',
        message: 'No property found with that ID.',
      });
    }

    // Cascade delete all dependent records
    await Promise.allSettled([
      TokenRequest.deleteMany({ property: property._id }),
      VisitRequest.deleteMany({ property: property._id }),
      PropertyEnquiry.deleteMany({ property: property._id }),
      Favorite.deleteMany({ property: property._id }),
      Notification.deleteMany({ 'metadata.propertyId': property._id }),
    ]);

    res.status(200).json({
      status: 'success',
      message: 'Property listing and associated records deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a new property listing (for a Builder / Owner) by Admin
// @route   POST /api/admin/properties
// @access  Private (Admin only)
exports.createProperty = async (req, res, next) => {
  try {
    const {
      title,
      owner,
      developer,
      builderId,
      category,
      listingFor,
      propertyType,
      city,
      locality,
      fullAddress,
      pincode,
      state,
      price,
      bedrooms,
      bathrooms,
      carpetArea,
      builtUpArea,
      floorNo,
      totalFloors,
      totalUnits,
      projectStatus,
      ageOfProperty,
      furnishing,
      facingDirection,
      parking,
      possessionDate,
      reraNumber,
      reraRegistered,
      listingTier,
      brokerageFee,
      vastuCompliant,
      loanApproved,
      description,
      adminNote,
      approvalStatus,
      amenities,
      ocReceived,
      ccReceived,
      keyHandover,
      allowInstallments,
    } = req.body;

    const ownerId = owner || developer || builderId;
    if (!ownerId || !mongoose.Types.ObjectId.isValid(String(ownerId))) {
      return res.status(400).json({
        status: 'fail',
        message: 'A valid Builder / User ID is required to create a property listing.',
      });
    }

    const ownerUser = await User.findById(ownerId);
    if (!ownerUser) {
      return res.status(404).json({
        status: 'fail',
        message: 'Selected builder / user account was not found.',
      });
    }

    if (!title || !String(title).trim() || !city || !String(city).trim() || !locality || !String(locality).trim()) {
      return res.status(400).json({
        status: 'fail',
        message: 'Property Title, City, and Locality are required.',
      });
    }

    // Parse Multiple RERA Numbers
    let rawRera = req.body.reraNumbers !== undefined ? req.body.reraNumbers : (reraNumber || ownerUser.reraNumber || '');
    let parsedRera = [];
    if (typeof rawRera === 'string') {
      try {
        const parsed = JSON.parse(rawRera);
        if (Array.isArray(parsed)) parsedRera = parsed;
        else if (parsed && typeof parsed === 'object') parsedRera = [parsed];
        else if (parsed) parsedRera = [{ reraNumber: String(parsed) }];
      } catch {
        parsedRera = rawRera.includes(',')
          ? rawRera.split(',').map((r) => ({ reraNumber: r }))
          : (rawRera.trim() ? [{ reraNumber: rawRera }] : []);
      }
    } else if (Array.isArray(rawRera)) {
      parsedRera = rawRera;
    }
    const reraNumbers = parsedRera
      .map((item, idx) => {
        if (typeof item === 'string') {
          const trimmed = item.trim();
          return trimmed ? { name: `Phase ${idx + 1}`, reraNumber: trimmed } : null;
        }
        const num = String(item?.reraNumber || item?.number || '').trim();
        if (!num) return null;
        return { name: String(item?.name || `Phase ${idx + 1}`).trim(), reraNumber: num };
      })
      .filter(Boolean);
    const reraVal = reraNumbers[0]?.reraNumber || '';

    // Route uploaded files (property images, videos, per-BHK floor plans)
    const uploadedFiles = Array.isArray(req.files) ? req.files : [];
    const uploadedImages = [];
    const uploadedVideos = [];
    const bhkPlanUrls = {};
    for (const file of uploadedFiles) {
      const field = String(file.fieldname || '');
      if (field.startsWith('bhkPlan_')) {
        const idxKey = field.replace('bhkPlan_', '');
        bhkPlanUrls[idxKey] = await resolvePropertyMediaUrl(req, file, 'properties/plans');
      } else if (field.toLowerCase().includes('video') || (file.mimetype && file.mimetype.startsWith('video/'))) {
        uploadedVideos.push(await resolvePropertyMediaUrl(req, file, 'properties/videos'));
      } else {
        uploadedImages.push(await resolvePropertyMediaUrl(req, file, 'properties'));
      }
    }

    // Parse Multiple BHK configurations (for Developer/Builder Properties)
    let rawBhk = req.body.bhkConfigurations;
    if (typeof rawBhk === 'string') {
      try { rawBhk = JSON.parse(rawBhk); } catch { rawBhk = []; }
    }
    const normalizedBhkConfigs = Array.isArray(rawBhk)
      ? rawBhk
          .map((item, idx) => {
            const bhkLabel = String(item?.bhk || item?.bhkType || '').trim();
            const bhkPrice = Number(item?.price || item?.minPrice) || 0;
            if (!bhkLabel || bhkPrice <= 0) return null;
            return {
              bhk: bhkLabel,
              bhkType: bhkLabel,
              price: bhkPrice,
              minPrice: Number(item?.minPrice || bhkPrice) || 0,
              maxPrice: Number(item?.maxPrice || item?.minPrice || bhkPrice) || 0,
              priceRangeText: item?.priceRangeText ? String(item.priceRangeText).trim() : '',
              availableUnits: Number(item?.availableUnits) || 0,
              carpetArea: item?.carpetArea !== '' && item?.carpetArea !== undefined && !isNaN(Number(item.carpetArea)) ? Number(item.carpetArea) : null,
              planImage: bhkPlanUrls[String(idx)] || (item?.planImage ? String(item.planImage).trim() : null),
            };
          })
          .filter(Boolean)
      : [];

    let numericPrice = Number(price) || 0;
    if (normalizedBhkConfigs.length > 0 && numericPrice <= 0) {
      numericPrice = Math.min(...normalizedBhkConfigs.map((b) => b.price));
    }
    if (isNaN(numericPrice) || numericPrice <= 0) {
      return res.status(400).json({
        status: 'fail',
        message: 'Valid Property Price greater than 0 (or BHK Configuration pricing) is required.',
      });
    }

    const effectiveCategory = ['Residential', 'Commercial'].includes(category) ? category : 'Residential';
    const effectiveListingFor = ['Sale', 'Rent', 'Lease', 'PG', 'Resale'].includes(listingFor) ? listingFor : 'Sale';
    const effectivePropertyType = String(propertyType || (effectiveCategory === 'Commercial' ? 'Shop / Retail' : 'Apartment')).trim();

    const isBuilderAccount =
      String(ownerUser.role || '').toLowerCase() === 'builder' ||
      String(ownerUser.role || '').toLowerCase() === 'developer';

    const bodyImages = Array.isArray(req.body.images) ? req.body.images.filter(Boolean) : [];
    const bodyVideos = Array.isArray(req.body.videos) ? req.body.videos.filter(Boolean) : [];

    let rawAmenities = amenities;
    if (typeof rawAmenities === 'string' && rawAmenities.trim().startsWith('[')) {
      try { rawAmenities = JSON.parse(rawAmenities); } catch (_) {}
    }
    const normalizedAmenities = Array.isArray(rawAmenities)
      ? rawAmenities.map((a) => String(a).trim()).filter(Boolean)
      : (typeof rawAmenities === 'string' && rawAmenities.trim()
          ? rawAmenities.split(',').map((a) => a.trim()).filter(Boolean)
          : []);

    const resolvedCoords = await resolveCoordinatesAsync({
      city,
      locality,
      fullAddress,
      pincode,
      state,
      ...req.body,
    });

    const effectiveStatus = ['pending', 'approved', 'rejected'].includes(approvalStatus)
      ? approvalStatus
      : 'approved';

    const submissionId = `PRP-${Date.now().toString().slice(-6)}`;

    const propertyPayload = {
      submissionId,
      owner: ownerUser._id,
      listingAs: isBuilderAccount ? 'Developer / Builder' : 'Owner',
      userRole: isBuilderAccount ? 'builder' : (ownerUser.role || 'owner'),
      postedByRole: isBuilderAccount ? 'Builder' : 'Owner',
      category: effectiveCategory,
      listingFor: effectiveListingFor,
      propertyType: effectivePropertyType,
      title: String(title).trim(),
      city: String(city).trim(),
      state: String(state || '').trim(),
      locality: String(locality).trim(),
      fullAddress: String(fullAddress || `${locality}, ${city}`).trim(),
      pincode: String(pincode || '122001').trim(),
      price: numericPrice,
      bhkConfigurations: normalizedBhkConfigs,
      description: String(description || '').trim(),
      adminNote: String(adminNote || '').trim(),
      possessionDate: normalizePossessionDate(possessionDate || ''),
      reraNumber: reraVal,
      reraNumbers,
      amenities: normalizedAmenities,
      loanApproved: req.body.loanApproved === true || req.body.loanApproved === 'true',
      ocReceived: ocReceived === true || ocReceived === 'true',
      ccReceived: ccReceived === true || ccReceived === 'true',
      keyHandover: keyHandover === true || keyHandover === 'true',
      images: [...bodyImages, ...uploadedImages],
      videos: [...bodyVideos, ...uploadedVideos],
      propertyVideos: [...bodyVideos, ...uploadedVideos],
      location: {
        type: 'Point',
        coordinates: resolvedCoords,
      },
      approvalStatus: effectiveStatus,
      isLive: effectiveStatus === 'approved',
      isSold: false,
      saleStatus: 'available',
      reraRegistered: reraRegistered !== undefined
        ? (reraRegistered === true || reraRegistered === 'true')
        : reraNumbers.length > 0,
      vastuCompliant: vastuCompliant === true || vastuCompliant === 'true',
      loanApproved: loanApproved === true || loanApproved === 'true',
      brokerageFee: brokerageFee !== undefined && brokerageFee !== ''
        ? (Number(brokerageFee) || 0)
        : (isBuilderAccount ? 0 : undefined),
    };

    if (bedrooms !== undefined && bedrooms !== '') {
      propertyPayload.bedrooms = String(bedrooms).trim();
    } else if (normalizedBhkConfigs[0]?.bhk) {
      propertyPayload.bedrooms = normalizedBhkConfigs[0].bhk;
    }
    if (bathrooms !== undefined && bathrooms !== '') {
      propertyPayload.bathrooms = String(bathrooms).trim();
    }
    if (carpetArea !== undefined && carpetArea !== '' && !isNaN(Number(carpetArea))) {
      propertyPayload.carpetArea = Number(carpetArea);
    }
    if (builtUpArea !== undefined && builtUpArea !== '' && !isNaN(Number(builtUpArea))) {
      propertyPayload.builtUpArea = Number(builtUpArea);
    }
    if (floorNo) propertyPayload.floorNo = String(floorNo).trim();
    if (totalFloors) propertyPayload.totalFloors = String(totalFloors).trim();
    if (totalUnits !== undefined && totalUnits !== '' && !isNaN(Number(totalUnits))) {
      propertyPayload.totalUnits = Number(totalUnits);
    }
    if (projectStatus) propertyPayload.projectStatus = String(projectStatus).trim();
    if (ageOfProperty) propertyPayload.ageOfProperty = String(ageOfProperty).trim();
    if (listingTier) propertyPayload.listingTier = String(listingTier).trim();
    if (furnishing) propertyPayload.furnishing = String(furnishing).trim();
    if (facingDirection) propertyPayload.facingDirection = String(facingDirection).trim();
    if (parking) propertyPayload.parking = String(parking).trim();

    if (allowInstallments === true || allowInstallments === 'true') {
      let inst = req.body.installmentDetails || {};
      if (typeof inst === 'string') {
        try { inst = JSON.parse(inst); } catch { inst = {}; }
      }
      let downPaymentAmount = Number(inst.downPaymentAmount) || 0;
      let downPaymentPercentage = Number(inst.downPaymentPercentage) || 0;
      if (downPaymentPercentage > 0 && downPaymentAmount === 0 && numericPrice > 0) {
        downPaymentAmount = Math.round((numericPrice * downPaymentPercentage) / 100);
      } else if (downPaymentAmount > 0 && numericPrice > 0 && downPaymentPercentage === 0) {
        downPaymentPercentage = Math.round((downPaymentAmount / numericPrice) * 100);
      }
      const numberOfInstallments = Number(inst.numberOfInstallments) || 0;
      let installmentAmount = Number(inst.installmentAmount) || 0;
      if (installmentAmount === 0 && numberOfInstallments > 0 && numericPrice > 0) {
        installmentAmount = Math.round(Math.max(0, numericPrice - downPaymentAmount) / numberOfInstallments);
      }
      propertyPayload.allowInstallments = true;
      propertyPayload.installmentDetails = {
        downPaymentAmount,
        downPaymentPercentage,
        numberOfInstallments,
        installmentFrequency: inst.installmentFrequency || 'Monthly',
        installmentAmount,
        interestRate: Number(inst.interestRate) || 0,
        termsAndConditions: String(inst.termsAndConditions || '').trim(),
      };
    }

    if (isBuilderAccount) {
      propertyPayload.adminCommission = { type: 'percentage', rate: 0, amount: 0 };
      propertyPayload.commissionDiscount = {
        enabled: false,
        discountType: 'percentage',
        discountValue: 0,
        discountAmount: 0,
        netCommission: 0,
        discountOnCommissionOnly: true,
        notes: 'Developer / Builder listings carry 0% platform commission.',
      };
    }

    const newProperty = await Property.create(propertyPayload);
    await newProperty.populate('owner', 'name email phone role isVerified companyName reraNumber builderVerificationStatus agentVerificationStatus');

    res.status(201).json({
      status: 'success',
      message: 'Builder property listing created successfully.',
      data: {
        property: newProperty,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update property listing details by Admin (including installment options & pricing)
// @route   PUT /api/admin/properties/:id OR PATCH /api/admin/properties/:id
// @access  Private (Admin only)
exports.updateProperty = async (req, res, next) => {
  try {
    const property = await Property.findById(req.params.id);
    if (!property) {
      return res.status(404).json({
        status: 'fail',
        message: 'No property found with that ID.',
      });
    }

    const updateFields = { ...req.body };
    delete updateFields._id;
    delete updateFields.id;
    delete updateFields.__v;
    delete updateFields.createdAt;
    delete updateFields.updatedAt;

    // Update referenced owner user profile if specified
    if (property.owner && (updateFields.ownerName || updateFields.ownerPhone || updateFields.ownerEmail || updateFields.companyName)) {
      const userUpdate = {};
      if (updateFields.ownerName) userUpdate.name = String(updateFields.ownerName).trim();
      if (updateFields.ownerPhone) userUpdate.phone = String(updateFields.ownerPhone).trim();
      if (updateFields.ownerEmail) userUpdate.email = String(updateFields.ownerEmail).trim();
      if (updateFields.companyName) userUpdate.companyName = String(updateFields.companyName).trim();
      try {
        await User.findByIdAndUpdate(property.owner, userUpdate);
      } catch (uErr) {
        console.warn('Could not update property owner profile:', uErr.message);
      }
      delete updateFields.ownerName;
      delete updateFields.ownerPhone;
      delete updateFields.ownerEmail;
      delete updateFields.companyName;
    }

    // Normalize description
    if (updateFields.description !== undefined) {
      updateFields.description = String(updateFields.description || '').trim();
    }
    // Normalize adminNote
    if (
      updateFields.adminNote !== undefined ||
      updateFields.note !== undefined ||
      updateFields.noteForAdmin !== undefined ||
      updateFields.privateNote !== undefined
    ) {
      const rawNote =
        updateFields.adminNote !== undefined
          ? updateFields.adminNote
          : (updateFields.note !== undefined
              ? updateFields.note
              : (updateFields.noteForAdmin !== undefined
                  ? updateFields.noteForAdmin
                  : updateFields.privateNote));
      updateFields.adminNote = String(rawNote || '').trim();
    }

    // Normalize RERA number & registration array (single or multi-phase)
    if (updateFields.reraNumbers !== undefined) {
      let rawRera = updateFields.reraNumbers;
      if (typeof rawRera === 'string') {
        try { rawRera = JSON.parse(rawRera); } catch { rawRera = rawRera ? [{ reraNumber: rawRera }] : []; }
      }
      const normReras = Array.isArray(rawRera)
        ? rawRera
            .map((item, idx) => {
              if (typeof item === 'string') {
                const t = item.trim();
                return t ? { name: `Phase ${idx + 1}`, reraNumber: t } : null;
              }
              const num = String(item?.reraNumber || item?.number || '').trim();
              return num ? { name: String(item?.name || `Phase ${idx + 1}`).trim(), reraNumber: num } : null;
            })
            .filter(Boolean)
        : [];
      updateFields.reraNumbers = normReras;
      updateFields.reraNumber = normReras[0]?.reraNumber || '';
    } else if (updateFields.reraNumber !== undefined) {
      const rNum = String(updateFields.reraNumber || '').trim();
      updateFields.reraNumber = rNum;
      if (rNum) {
        updateFields.reraNumbers = [{ name: 'Phase 1', reraNumber: rNum }];
      }
    }

    // Normalize amenities (JSON array or comma-separated)
    if (typeof updateFields.amenities === 'string') {
      if (updateFields.amenities.trim().startsWith('[')) {
        try {
          updateFields.amenities = JSON.parse(updateFields.amenities);
        } catch {
          updateFields.amenities = [];
        }
      } else {
        updateFields.amenities = updateFields.amenities
          .split(',')
          .map((a) => a.trim())
          .filter(Boolean);
      }
    }
    if (Array.isArray(updateFields.amenities)) {
      updateFields.amenities = updateFields.amenities.map((a) => String(a).trim()).filter(Boolean);
    }

    // Statutory, compliance & handover booleans
    if (updateFields.loanApproved !== undefined) {
      updateFields.loanApproved = updateFields.loanApproved === true || updateFields.loanApproved === 'true';
    }
    if (updateFields.ocReceived !== undefined) {
      updateFields.ocReceived = updateFields.ocReceived === true || updateFields.ocReceived === 'true';
    }
    if (updateFields.ccReceived !== undefined) {
      updateFields.ccReceived = updateFields.ccReceived === true || updateFields.ccReceived === 'true';
    }
    if (updateFields.keyHandover !== undefined) {
      updateFields.keyHandover = updateFields.keyHandover === true || updateFields.keyHandover === 'true';
    }
    if (updateFields.vastuCompliant !== undefined) {
      updateFields.vastuCompliant = updateFields.vastuCompliant === true || updateFields.vastuCompliant === 'true';
    }
    if (updateFields.reraRegistered !== undefined) {
      updateFields.reraRegistered = updateFields.reraRegistered === true || updateFields.reraRegistered === 'true';
    }
    if (updateFields.totalUnits !== undefined && updateFields.totalUnits !== '' && !isNaN(Number(updateFields.totalUnits))) {
      updateFields.totalUnits = Number(updateFields.totalUnits);
    }
    if (updateFields.towers !== undefined && updateFields.towers !== '' && !isNaN(Number(updateFields.towers))) {
      updateFields.towers = Number(updateFields.towers);
    }
    if (updateFields.brokerageFee !== undefined && updateFields.brokerageFee !== '' && !isNaN(Number(updateFields.brokerageFee))) {
      updateFields.brokerageFee = Number(updateFields.brokerageFee);
    }

    // Multipart uploads (images, videos, per-BHK floor plans, verification docs) + existing retained URLs
    const PROPERTY_DOC_KEYS = [
      'titleDeed',
      'saleDeed',
      'occupancyCertificate',
      'completionCertificate',
      'khataExtract',
      'electricityBill',
      'taxReceipt',
      'otherDoc',
      'reraCertificate',
      'identityProof',
    ];
    const uploadedFiles = Array.isArray(req.files) ? req.files : [];
    const newUploadedImages = [];
    const newUploadedVideos = [];
    const bhkPlanUrls = {};
    const newUploadedDocs = {};
    for (const file of uploadedFiles) {
      const field = String(file.fieldname || '');
      if (field.startsWith('bhkPlan_')) {
        const idxKey = field.replace('bhkPlan_', '');
        bhkPlanUrls[idxKey] = await resolvePropertyMediaUrl(req, file, 'properties/plans');
      } else if (field.startsWith('doc_')) {
        const docKey = field.replace('doc_', '');
        if (PROPERTY_DOC_KEYS.includes(docKey)) {
          newUploadedDocs[docKey] = await resolvePropertyMediaUrl(req, file, 'properties/documents');
        }
      } else if (field.toLowerCase().includes('video') || (file.mimetype && file.mimetype.startsWith('video/'))) {
        newUploadedVideos.push(await resolvePropertyMediaUrl(req, file, 'properties/videos'));
      } else {
        newUploadedImages.push(await resolvePropertyMediaUrl(req, file, 'properties'));
      }
    }

    if (updateFields.propertyDocuments !== undefined || Object.keys(newUploadedDocs).length > 0) {
      let incomingDocs = updateFields.propertyDocuments;
      if (typeof incomingDocs === 'string') {
        try {
          incomingDocs = JSON.parse(incomingDocs);
        } catch {
          incomingDocs = {};
        }
      }
      const existingDocs = property.propertyDocuments?.toObject
        ? property.propertyDocuments.toObject()
        : (property.propertyDocuments || {});
      const mergedDocs = {
        ...existingDocs,
        ...(incomingDocs && typeof incomingDocs === 'object' ? incomingDocs : {}),
        ...newUploadedDocs,
      };
      if (!mergedDocs.titleDeed && mergedDocs.saleDeed) {
        mergedDocs.titleDeed = mergedDocs.saleDeed;
      }
      updateFields.propertyDocuments = mergedDocs;
    }

    if (updateFields.existingImages !== undefined) {
      let keptImgs = [];
      try { keptImgs = JSON.parse(updateFields.existingImages); } catch { keptImgs = []; }
      updateFields.images = [...(Array.isArray(keptImgs) ? keptImgs.filter(Boolean) : []), ...newUploadedImages];
      delete updateFields.existingImages;
    } else if (updateFields.images !== undefined) {
      const base = Array.isArray(updateFields.images) ? updateFields.images.filter(Boolean) : [];
      updateFields.images = [...base, ...newUploadedImages];
    } else if (newUploadedImages.length > 0) {
      updateFields.images = [...(property.images || []), ...newUploadedImages];
    }

    if (updateFields.existingVideos !== undefined) {
      let keptVids = [];
      try { keptVids = JSON.parse(updateFields.existingVideos); } catch { keptVids = []; }
      const mergedVids = [...(Array.isArray(keptVids) ? keptVids.filter(Boolean) : []), ...newUploadedVideos];
      updateFields.videos = mergedVids;
      updateFields.propertyVideos = mergedVids;
      delete updateFields.existingVideos;
    } else if (updateFields.videos !== undefined) {
      const baseVids = Array.isArray(updateFields.videos) ? updateFields.videos.filter(Boolean) : [];
      const mergedVids = [...baseVids, ...newUploadedVideos];
      updateFields.videos = mergedVids;
      updateFields.propertyVideos = mergedVids;
    } else if (newUploadedVideos.length > 0) {
      const mergedVids = [...(property.videos || []), ...newUploadedVideos];
      updateFields.videos = mergedVids;
      updateFields.propertyVideos = mergedVids;
    }

    if (
      updateFields.latitude !== undefined ||
      updateFields.longitude !== undefined ||
      updateFields.city !== undefined ||
      updateFields.locality !== undefined ||
      updateFields.fullAddress !== undefined
    ) {
      const mergedLoc = { ...property.toObject(), ...updateFields };
      const resolvedCoords = await resolveCoordinatesAsync(mergedLoc);
      updateFields.location = {
        type: 'Point',
        coordinates: resolvedCoords,
      };
      delete updateFields.latitude;
      delete updateFields.longitude;
    }

    if (updateFields.owner && mongoose.Types.ObjectId.isValid(String(updateFields.owner))) {
      updateFields.owner = updateFields.owner;
    }

    // Number sanitization
    if (updateFields.price !== undefined) updateFields.price = Number(updateFields.price) || 0;
    if (updateFields.securityDeposit !== undefined) updateFields.securityDeposit = Number(updateFields.securityDeposit) || 0;
    if (updateFields.maintenanceCharges !== undefined) updateFields.maintenanceCharges = Number(updateFields.maintenanceCharges) || 0;
    if (updateFields.carpetArea !== undefined && updateFields.carpetArea !== '') updateFields.carpetArea = Number(updateFields.carpetArea);
    if (updateFields.builtUpArea !== undefined && updateFields.builtUpArea !== '') updateFields.builtUpArea = Number(updateFields.builtUpArea);

    if (req.body.possessionDate !== undefined) {
      updateFields.possessionDate = normalizePossessionDate(req.body.possessionDate);
    }

    // Handle installment options normalization
    if (updateFields.allowInstallments !== undefined || updateFields.installmentDetails !== undefined) {
      const allowInstallments = updateFields.allowInstallments === true || updateFields.allowInstallments === 'true';
      updateFields.allowInstallments = allowInstallments;
      if (allowInstallments && updateFields.installmentDetails) {
        const details = typeof updateFields.installmentDetails === 'string'
          ? JSON.parse(updateFields.installmentDetails)
          : updateFields.installmentDetails;

        const price = Number(updateFields.price) || Number(property.price) || 0;
        let downPaymentAmount = Number(details.downPaymentAmount) || 0;
        let downPaymentPercentage = Number(details.downPaymentPercentage) || 0;

        if (downPaymentPercentage > 0 && (!downPaymentAmount || downPaymentAmount === 0) && price > 0) {
          downPaymentAmount = Math.round((price * downPaymentPercentage) / 100);
        } else if (downPaymentAmount > 0 && price > 0 && (!downPaymentPercentage || downPaymentPercentage === 0)) {
          downPaymentPercentage = Math.round((downPaymentAmount / price) * 100);
        }

        const numberOfInstallments = Number(details.numberOfInstallments) || 0;
        let installmentAmount = Number(details.installmentAmount) || 0;

        if ((!installmentAmount || installmentAmount === 0) && numberOfInstallments > 0 && price > 0) {
          const remainingBalance = Math.max(0, price - downPaymentAmount);
          installmentAmount = Math.round(remainingBalance / numberOfInstallments);
        }

        const freq = details.installmentFrequency || 'Monthly';
        const durationMonths = Number(details.installmentDurationMonths) || (
          freq === 'Quarterly' ? numberOfInstallments * 3 :
          freq === 'Bi-annual' ? numberOfInstallments * 6 :
          freq === 'Yearly' ? numberOfInstallments * 12 :
          numberOfInstallments
        );

        updateFields.installmentDetails = {
          downPaymentAmount,
          downPaymentPercentage,
          numberOfInstallments,
          installmentFrequency: freq,
          installmentAmount,
          interestRate: Number(details.interestRate) || 0,
          installmentDurationMonths: durationMonths,
          gracePeriodDays: Number(details.gracePeriodDays) || 0,
          termsAndConditions: (details.termsAndConditions || '').trim(),
          milestones: Array.isArray(details.milestones) ? details.milestones : [],
        };
      } else if (!allowInstallments) {
        updateFields.installmentDetails = {
          downPaymentAmount: 0,
          downPaymentPercentage: 0,
          numberOfInstallments: 0,
          installmentFrequency: 'Monthly',
          installmentAmount: 0,
          interestRate: 0,
          installmentDurationMonths: 0,
          gracePeriodDays: 0,
          termsAndConditions: '',
          milestones: [],
        };
      }
    }

    // Security deposit and duration rule: Remove / clear for properties available for sale
    const targetListingFor = updateFields.listingFor || property.listingFor;
    if (String(targetListingFor || '').trim().toLowerCase() === 'sale') {
      updateFields.securityDeposit = undefined;
      updateFields.securityDepositDuration = undefined;
    }

    // Handle multiple BHK configurations: BHK, Price, Carpet Area, and Floor Plan Image/PDF
    if (updateFields.bhkConfigurations !== undefined) {
      let configs = updateFields.bhkConfigurations;
      if (typeof configs === 'string') {
        try {
          configs = JSON.parse(configs);
        } catch {
          configs = [];
        }
      }
      if (Array.isArray(configs)) {
        updateFields.bhkConfigurations = configs
          .map((item, idx) => {
            const plan =
              bhkPlanUrls[String(idx)] ||
              (item.planImage ? String(item.planImage).trim() : (item.planImageUrl ? String(item.planImageUrl).trim() : (item.floorPlan ? String(item.floorPlan).trim() : (item.floorPlanUrl ? String(item.floorPlanUrl).trim() : (item.pdfUrl ? String(item.pdfUrl).trim() : (item.planPdf ? String(item.planPdf).trim() : null))))));
            const basePrice = Number(item.price || item.minPrice) || 0;
            return {
              bhk: item.bhk || item.bhkType || '',
              bhkType: item.bhk || item.bhkType || '',
              price: basePrice,
              minPrice: Number(item.minPrice || basePrice) || 0,
              maxPrice: Number(item.maxPrice || item.minPrice || basePrice) || 0,
              priceRangeText: item.priceRangeText ? String(item.priceRangeText).trim() : '',
              availableUnits: Number(item.availableUnits) || 0,
              carpetArea: item.carpetArea !== undefined && item.carpetArea !== null && !isNaN(Number(item.carpetArea)) ? Number(item.carpetArea) : null,
              planImage: plan,
              floorPlan: plan,
              floorPlanUrl: plan,
            };
          })
          .filter((b) => b.bhk && b.price > 0);
      } else {
        updateFields.bhkConfigurations = [];
      }
      if (Array.isArray(updateFields.bhkConfigurations) && updateFields.bhkConfigurations.length > 0 && (!updateFields.price || Number(updateFields.price) <= 0)) {
        updateFields.price = Math.min(...updateFields.bhkConfigurations.map((b) => b.price));
      }
    }

    if (updateFields.approvalStatus && ['approved', 'pending', 'rejected'].includes(updateFields.approvalStatus)) {
      updateFields.isLive = updateFields.approvalStatus === 'approved';
    }

    // Handle Admin Commission and Commission Discount updates
    if (updateFields.adminCommission !== undefined || updateFields.commissionDiscount !== undefined) {
      const isBuilder =
        property.userRole === 'builder' ||
        property.postedByRole === 'Builder' ||
        (property.listingAs || '').toLowerCase().includes('builder') ||
        (property.listingAs || '').toLowerCase().includes('developer');

      const { adminCommission, commissionDiscount } = calculateCommissionAndDiscount(
        updateFields.price || property.price,
        updateFields.adminCommission || property.adminCommission,
        updateFields.commissionDiscount || property.commissionDiscount,
        isBuilder
      );
      updateFields.adminCommission = adminCommission;
      updateFields.commissionDiscount = commissionDiscount;
    }

    const updatedProperty = await Property.findByIdAndUpdate(req.params.id, updateFields, {
      new: true,
      runValidators: true,
    }).populate('owner', 'name email phone role isVerified companyName');

    res.status(200).json({
      status: 'success',
      message: 'Property listing updated successfully.',
      data: {
        property: updatedProperty,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update Admin Commission & Commission-Absorbed Discount anytime (Admin can edit later)
// @route   PATCH /api/admin/properties/:id/commission-discount
// @access  Private (Admin only)
exports.updateCommissionDiscount = async (req, res, next) => {
  try {
    const property = await Property.findById(req.params.id).populate('owner', 'name email phone role isVerified');
    if (!property) {
      return res.status(404).json({
        status: 'fail',
        message: 'No property found with that ID.',
      });
    }

    const isBuilder =
      property.userRole === 'builder' ||
      property.postedByRole === 'Builder' ||
      (property.listingAs || '').toLowerCase().includes('builder') ||
      (property.listingAs || '').toLowerCase().includes('developer');

    const { adminCommission, commissionDiscount } = calculateCommissionAndDiscount(
      property.price,
      req.body.adminCommission || property.adminCommission,
      req.body.commissionDiscount !== undefined ? req.body.commissionDiscount : req.body,
      isBuilder
    );

    const updatedProperty = await Property.findByIdAndUpdate(
      req.params.id,
      { adminCommission, commissionDiscount },
      { new: true, runValidators: true }
    ).populate('owner', 'name email phone role isVerified');

    res.status(200).json({
      status: 'success',
      message: 'Property commission and discount settings updated successfully.',
      data: {
        property: updatedProperty,
        pricingSummary: {
          originalPrice: updatedProperty.price,
          discountAmount: commissionDiscount.discountAmount,
          effectivePrice: Math.max(0, updatedProperty.price - commissionDiscount.discountAmount),
          grossCommission: adminCommission.amount,
          netCommission: commissionDiscount.netCommission,
          sellerPayout: updatedProperty.price,
          discountOnCommissionOnly: true,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update property investment score (Admin Curated)
// @route   PUT /api/admin/properties/:id/investment-score
// @access  Private (Admin only)
exports.updateInvestmentScore = async (req, res, next) => {
  try {
    const { id } = req.params;
    const query = mongoose.Types.ObjectId.isValid(id)
      ? { _id: id }
      : { submissionId: id };
    const property = await Property.findOne(query);

    if (!property) {
      return res.status(404).json({
        status: 'fail',
        message: 'No property found with that ID.',
      });
    }

    const connectivity = Number(req.body.connectivity ?? req.body.metrics?.connectivity);
    const rentalPotential = Number(req.body.rentalPotential ?? req.body.metrics?.rentalPotential);
    const growthPotential = Number(req.body.growthPotential ?? req.body.metrics?.growthPotential);
    const familyLiving = Number(req.body.familyLiving ?? req.body.metrics?.familyLiving);
    const futureDemand = Number(req.body.futureDemand ?? req.body.metrics?.futureDemand);

    if (
      isNaN(connectivity) ||
      isNaN(rentalPotential) ||
      isNaN(growthPotential) ||
      isNaN(familyLiving) ||
      isNaN(futureDemand)
    ) {
      return res.status(400).json({
        status: 'fail',
        message: 'All 5 metrics (connectivity, rentalPotential, growthPotential, familyLiving, futureDemand) are required numbers between 0 and 10.',
      });
    }

    const metricsList = [connectivity, rentalPotential, growthPotential, familyLiving, futureDemand];
    if (metricsList.some((val) => val < 0 || val > 10)) {
      return res.status(400).json({
        status: 'fail',
        message: 'All metric scores must be between 0 and 10.',
      });
    }

    const {
      roundToOneDecimal,
      calculateGrade,
      calculateOverallFromMetrics,
    } = require('../../utils/investmentScore.helper');

    const metrics = {
      connectivity: roundToOneDecimal(connectivity),
      rentalPotential: roundToOneDecimal(rentalPotential),
      growthPotential: roundToOneDecimal(growthPotential),
      familyLiving: roundToOneDecimal(familyLiving),
      futureDemand: roundToOneDecimal(futureDemand),
    };

    const overall = req.body.overall !== undefined
      ? roundToOneDecimal(Number(req.body.overall))
      : calculateOverallFromMetrics(metrics);

    const grade = req.body.grade || calculateGrade(overall);

    const investmentScoreData = {
      overall,
      grade,
      metrics,
      updatedAt: new Date(),
    };

    const updatedProperty = await Property.findOneAndUpdate(
      query,
      { investmentScore: investmentScoreData },
      { new: true, runValidators: true }
    );

    const fullScoreResponse = {
      overall: updatedProperty.investmentScore.overall,
      grade: updatedProperty.investmentScore.grade,
      metrics: updatedProperty.investmentScore.metrics,
      connectivity: updatedProperty.investmentScore.metrics?.connectivity ?? metrics.connectivity,
      rentalPotential: updatedProperty.investmentScore.metrics?.rentalPotential ?? metrics.rentalPotential,
      growthPotential: updatedProperty.investmentScore.metrics?.growthPotential ?? metrics.growthPotential,
      familyLiving: updatedProperty.investmentScore.metrics?.familyLiving ?? metrics.familyLiving,
      futureDemand: updatedProperty.investmentScore.metrics?.futureDemand ?? metrics.futureDemand,
    };

    res.status(200).json({
      status: 'success',
      message: 'Property investment score updated successfully.',
      data: {
        investmentScore: fullScoreResponse,
        property: updatedProperty,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get property investment score
// @route   GET /api/admin/properties/:id/investment-score
// @access  Private (Admin only)
exports.getInvestmentScore = async (req, res, next) => {
  try {
    const property = await Property.findById(req.params.id).select('title submissionId investmentScore city locality category');

    if (!property) {
      return res.status(404).json({
        status: 'fail',
        message: 'No property found with that ID.',
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        investmentScore: property.investmentScore,
        property,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Mark a property as sold by Admin (initiates 3-day confirmation countdown)
// @route   PATCH /api/admin/properties/:id/mark-sold
// @access  Private (Admin only)
exports.markPropertyAsSold = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { notes, triggerDays } = req.body;

    const property = await Property.findById(id).populate('owner', 'name email phone');
    if (!property) {
      return res.status(404).json({
        status: 'fail',
        message: 'No property found with that ID.',
      });
    }

    // Days until confirmation notification triggers (default 3 days, support custom / 0 for testing)
    const days = triggerDays !== undefined && !isNaN(Number(triggerDays)) ? Number(triggerDays) : 3;
    const soldMarkedAt = new Date();
    const saleConfirmationDueDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    property.saleStatus = 'marked_as_sold';
    property.soldMarkedAt = soldMarkedAt;
    property.saleConfirmationDueDate = saleConfirmationDueDate;
    property.saleNotificationSent = false;
    property.soldByAdmin = req.admin?._id;
    property.saleNotes = notes || req.body.saleNotes || 'Marked as sold by Admin';
    // Notice: Property remains visible/available in the app until confirmation
    await property.save();

    // Trigger immediate notification if days === 0 (instant test mode)
    if (days === 0) {
      const { checkAndTriggerSaleConfirmationNotifications } = require('../../services/saleConfirmation.service');
      await checkAndTriggerSaleConfirmationNotifications();
    } else {
      // Send preliminary notice to owner
      try {
        if (property.owner && (property.owner._id || property.owner)) {
          await Notification.create({
            recipient: property.owner._id || property.owner,
            title: 'Property Listing Marked as Sold 🏷️',
            message: `Your property "${property.title}" has been marked as sold by admin. A sale confirmation notification will be verified after 3 days.`,
            type: 'property_sale',
            metadata: {
              propertyId: property._id,
              submissionId: property.submissionId,
              action: 'marked_as_sold',
            },
            isRead: false,
          });
        }
      } catch (notifErr) {
        console.warn('⚠️ Notification creation notice:', notifErr.message);
      }
    }

    res.status(200).json({
      status: 'success',
      message: `Property "${property.title}" marked as sold. Sale confirmation notification will trigger in ${days} day(s).`,
      data: {
        property,
        saleStatus: property.saleStatus,
        soldMarkedAt: property.soldMarkedAt,
        saleConfirmationDueDate: property.saleConfirmationDueDate,
        daysUntilConfirmation: days,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Confirm or reject property sale status by Admin
//          - If confirmed: property is marked as sold and NO LONGER displayed in the app (isLive: false)
//          - If not confirmed: property remains available in the app (isLive: true, saleStatus: available)
// @route   PATCH /api/admin/properties/:id/confirm-sale
// @access  Private (Admin only)
exports.confirmPropertySale = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { confirmed, notes } = req.body;

    const isConfirmed = confirmed === true || confirmed === 'true';

    const property = await Property.findById(id).populate('owner', 'name email phone');
    if (!property) {
      return res.status(404).json({
        status: 'fail',
        message: 'No property found with that ID.',
      });
    }

    if (isConfirmed) {
      // 1. Confirmed: Property is marked sold and removed from app display
      property.isSold = true;
      property.saleStatus = 'sold';
      property.isLive = false; // No longer displayed in the app
      property.saleConfirmedAt = new Date();
      if (notes) property.saleNotes = notes;
      await property.save();

      // Notifications
      try {
        if (property.owner && (property.owner._id || property.owner)) {
          await Notification.create({
            recipient: property.owner._id || property.owner,
            title: 'Property Sale Confirmed! 🎉',
            message: `Congratulations! Your property "${property.title}" sale has been officially confirmed by admin. The listing has been archived from public feeds.`,
            type: 'property_sale',
            metadata: {
              propertyId: property._id,
              submissionId: property.submissionId,
              action: 'sale_confirmed',
            },
            isRead: false,
          });
        }
      } catch (notifErr) {
        console.warn('⚠️ Owner notification notice:', notifErr.message);
      }

      return res.status(200).json({
        status: 'success',
        message: `Property sale confirmed successfully! The listing "${property.title}" is officially sold and will no longer be displayed in the app.`,
        data: {
          property,
          isSold: true,
          isLive: false,
          saleStatus: 'sold',
          displayedInApp: false,
        },
      });
    } else {
      // 2. Not Confirmed: Property remains available in the app
      property.isSold = false;
      property.saleStatus = 'available';
      if (property.approvalStatus === 'approved') {
        property.isLive = true; // Remains available in the app
      }
      property.saleCancelledAt = new Date();
      if (notes) property.saleNotes = notes;
      await property.save();

      // Notifications
      try {
        if (property.owner && (property.owner._id || property.owner)) {
          await Notification.create({
            recipient: property.owner._id || property.owner,
            title: 'Property Sale Not Confirmed - Listing Active 🏡',
            message: `The sale for your property "${property.title}" was not confirmed. Your listing remains active and available on GharMB.`,
            type: 'property_sale',
            metadata: {
              propertyId: property._id,
              submissionId: property.submissionId,
              action: 'sale_not_confirmed',
            },
            isRead: false,
          });
        }
      } catch (notifErr) {
        console.warn('⚠️ Owner notification notice:', notifErr.message);
      }

      return res.status(200).json({
        status: 'success',
        message: `Property sale was not confirmed. The listing "${property.title}" remains active and available in the app.`,
        data: {
          property,
          isSold: false,
          isLive: property.isLive,
          saleStatus: 'available',
          displayedInApp: true,
        },
      });
    }
  } catch (error) {
    next(error);
  }
};

// @desc    Check and trigger 3-day sale confirmation notifications manually or on-demand
// @route   GET /api/admin/properties/check-sale-confirmations
// @access  Private (Admin only)
exports.checkSaleConfirmations = async (req, res, next) => {
  try {
    const { checkAndTriggerSaleConfirmationNotifications } = require('../../services/saleConfirmation.service');
    const result = await checkAndTriggerSaleConfirmationNotifications();

    res.status(200).json({
      status: 'success',
      message: `Sale confirmation check executed successfully. ${result.count} notification(s) triggered.`,
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Instantly toggle Sold Out status on a property by Admin
// @route   PATCH /api/admin/properties/:id/toggle-sold
// @access  Private (Admin only)
exports.toggleSoldStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isSold, notes } = req.body;

    const property = await Property.findById(id).populate('owner', 'name email phone');
    if (!property) {
      return res.status(404).json({
        status: 'fail',
        message: 'No property found with that ID.',
      });
    }

    const targetSold = isSold !== undefined ? (isSold === true || isSold === 'true') : !property.isSold;

    property.isSold = targetSold;
    property.saleStatus = targetSold ? 'sold' : 'available';
    // If approved, keep live so clients can view the "Sold Out" state with disabled actions
    if (property.approvalStatus === 'approved') {
      property.isLive = true;
    }
    if (targetSold) {
      property.soldMarkedAt = new Date();
      property.saleConfirmedAt = new Date();
      property.soldByAdmin = req.admin?._id;
      property.saleNotes = notes || 'Marked as Sold Out by Admin';
    } else {
      property.saleCancelledAt = new Date();
      property.saleNotes = notes || 'Relisted as Available by Admin';
    }

    await property.save();

    // Send notification to Owner
    try {
      if (property.owner && (property.owner._id || property.owner)) {
        await Notification.create({
          recipient: property.owner._id || property.owner,
          title: targetSold ? 'Property Listing Marked as Sold Out 🏷️' : 'Property Listing Relisted as Available 🏡',
          message: targetSold
            ? `Your property "${property.title}" has been marked as Sold Out by admin.`
            : `Your property "${property.title}" has been relisted as available on GharMB.`,
          type: 'property_sale',
          metadata: {
            propertyId: property._id,
            submissionId: property.submissionId,
            action: targetSold ? 'marked_sold' : 'relisted',
          },
          isRead: false,
        });
      }
    } catch (notifErr) {
      console.warn('⚠️ Notification notice:', notifErr.message);
    }

    res.status(200).json({
      status: 'success',
      message: targetSold
        ? `Property "${property.title}" marked as Sold Out.`
        : `Property "${property.title}" relisted as Available.`,
      data: {
        property,
        isSold: property.isSold,
        saleStatus: property.saleStatus,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Toggle or set Key Handover status for a property by Admin
// @route   PATCH /api/admin/properties/:id/key-handover
// @access  Private (Admin only)
exports.toggleKeyHandover = async (req, res, next) => {
  try {
    const property = await Property.findById(req.params.id).populate('owner', 'name email phone');
    if (!property) {
      return res.status(404).json({
        status: 'fail',
        message: 'No property found with that ID.',
      });
    }

    const nextStatus =
      req.body?.keyHandover !== undefined
        ? (req.body.keyHandover === true || req.body.keyHandover === 'true')
        : !property.keyHandover;

    property.keyHandover = nextStatus;
    await property.save();

    res.status(200).json({
      status: 'success',
      message: `Key handover status updated to ${nextStatus ? 'Ready for Handover' : 'Not Ready'}.`,
      data: {
        property,
        keyHandover: property.keyHandover,
      },
    });
  } catch (error) {
    next(error);
  }
};



