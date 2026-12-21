/**
 * Admin Developer Project Controller
 * Provides moderation and review workflows for Developer / Builder Projects.
 */

const Project = require('../../models/project.model');
const User = require('../../models/user.model');
const DeveloperEnquiry = require('../../models/developer-enquiry.model');
const { resolveCoordinatesAsync, reverseGeocodeCoordinates, geocodeAddressAsync, CITY_COORDINATES } = require('../../utils/geocoder.helper');
const firebaseStorageService = require('../../services/firebaseStorage.service');

const resolveProjectMediaUrl = async (req, file, folder = 'projects') => {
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

// @desc Resolve the address entered in the admin project form to a map center
// @route POST /api/admin/projects/resolve-location
// @access Private (Admin)
exports.resolveProjectLocation = async (req, res, next) => {
  try {
    // Text search only centers the map. A failed search must never create a default pin.
    if (typeof req.body?.query === 'string') {
      const query = req.body.query.trim().slice(0, 180);
      if (!query) return res.status(400).json({ status: 'fail', message: 'Enter a location to search.' });
      const key = query.toLowerCase().split(',')[0].trim();
      const knownCity = Object.hasOwn(CITY_COORDINATES, key) ? CITY_COORDINATES[key] : null;
      const coordinates = query.toLowerCase() === key && knownCity ? knownCity : await geocodeAddressAsync({ query });
      if (!coordinates) return res.status(404).json({ status: 'fail', message: 'Location not found.' });
      return res.status(200).json({ status: 'success', data: { coordinates } });
    }

    const coordinates = await resolveCoordinatesAsync({
      locality: req.body?.locality,
      city: req.body?.city,
      fullAddress: req.body?.fullAddress,
      pincode: req.body?.pincode,
      state: req.body?.state,
      latitude: req.body?.latitude,
      longitude: req.body?.longitude,
    });

    res.status(200).json({
      status: 'success',
      data: { coordinates },
    });
  } catch (error) {
    next(error);
  }
};

// @desc Reverse-geocode a selected project map point into address fields
// @route POST /api/admin/projects/reverse-location
// @access Private (Admin)
exports.reverseProjectLocation = async (req, res, next) => {
  try {
    const address = await reverseGeocodeCoordinates(req.body?.latitude, req.body?.longitude);
    res.status(200).json({
      status: 'success',
      data: { address },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all developer projects (with filters for status, projectType, approvalStatus)
// @route   GET /api/admin/projects
// @access  Private (Admin only)
exports.getAllProjects = async (req, res, next) => {
  try {
    const { approvalStatus, projectType, city, search } = req.query;
    const filter = {};

    // Ensure projects belong to existing users
    const validUserIds = await User.distinct('_id');
    filter.developer = { $in: validUserIds };

    if (approvalStatus) filter.approvalStatus = approvalStatus;
    if (projectType) filter.projectType = projectType;
    if (city) filter.city = new RegExp(city, 'i');

    if (search) {
      const searchRegex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { projectName: searchRegex },
        { developerName: searchRegex },
        { city: searchRegex },
        { locality: searchRegex },
        { reraProjectNumber: searchRegex },
        { reraNumbers: searchRegex },
        { submissionId: searchRegex },
      ];
    }

    const projects = await Project.find(filter)
      .sort({ createdAt: -1 })
      .populate('developer', 'name companyName email phone reraNumber builderDocs isVerified');

    const enrichedProjects = projects.map((p) => {
      const obj = p.toObject ? p.toObject({ virtuals: true }) : { ...p };
      obj.reraNumbers = Array.isArray(obj.reraNumbers) && obj.reraNumbers.length > 0
        ? obj.reraNumbers.map((r, idx) => {
            if (typeof r === 'string') return { name: `Phase ${idx + 1}`, reraNumber: r.trim() };
            return {
              name: String(r?.name || '').trim(),
              reraNumber: String(r?.reraNumber || '').trim(),
            };
          }).filter(r => r.reraNumber)
        : (obj.reraProjectNumber ? [{ name: 'Phase 1', reraNumber: obj.reraProjectNumber.trim() }] : []);
      obj.reraNumber = obj.reraNumbers[0]?.reraNumber || obj.reraProjectNumber || '';

      if (!obj.investmentScore || !obj.investmentScore.metrics) {
        obj.investmentScore = {
          overall: Number(obj.investmentScore?.overall) || 0,
          grade: obj.investmentScore?.grade || 'Not Rated',
          totalVotes: Number(obj.investmentScore?.totalVotes) || 0,
          metrics: {
            connectivity: Number(obj.investmentScore?.metrics?.connectivity) || 0,
            rentalPotential: Number(obj.investmentScore?.metrics?.rentalPotential) || 0,
            growthPotential: Number(obj.investmentScore?.metrics?.growthPotential) || 0,
            familyLiving: Number(obj.investmentScore?.metrics?.familyLiving) || 0,
            futureDemand: Number(obj.investmentScore?.metrics?.futureDemand) || 0,
          },
        };
      }
      return obj;
    });

    res.status(200).json({
      status: 'success',
      results: enrichedProjects.length,
      data: {
        projects: enrichedProjects,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Review and update developer project approval status (approve / reject)
// @route   PATCH /api/admin/projects/:id/status
// @access  Private (Admin only)
exports.updateProjectStatus = async (req, res, next) => {
  try {
    const rawStatus = req.body.approvalStatus || req.body.status;
    const rejectionReason = req.body.rejectionReason || req.body.rejectReason;

    if (!rawStatus || !['approved', 'rejected', 'pending'].includes(rawStatus)) {
      return res.status(400).json({
        status: 'fail',
        message: 'Valid approvalStatus or status (approved, rejected, pending) is required.',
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
    }

    const project = await Project.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true,
    }).populate('developer', 'name companyName email phone');

    if (!project) {
      return res.status(404).json({
        status: 'fail',
        message: 'No project found with that ID.',
      });
    }

    // Send notification to the Developer
    try {
      const Notification = require('../../models/notification.model');
      if (rawStatus === 'approved') {
        await Notification.create({
          recipient: project.developer._id,
          title: 'Project Listing Approved & Live! 🏗️',
          message: `Your project listing "${project.projectName}" (${project.submissionId || ''}) has been verified and approved by admin. It is now live in the project directory.`,
          type: 'verification',
          isRead: false,
        });
      } else if (rawStatus === 'rejected') {
        await Notification.create({
          recipient: project.developer._id,
          title: 'Project Listing Review Update',
          message: `Your project listing "${project.projectName}" was not approved. Reason: ${rejectionReason || 'Please review project details/documents and re-submit.'}`,
          type: 'verification',
          isRead: false,
        });
      }
    } catch (notifErr) {
      console.error('Error creating user notification for project moderation:', notifErr);
    }

    res.status(200).json({
      status: 'success',
      message: `Developer project approval status updated to ${rawStatus}.`,
      data: {
        project,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete developer project from platform
// @route   DELETE /api/admin/projects/:id
// @access  Private (Admin only)
// @desc    Create a new developer project listing by administrator
// @route   POST /api/admin/projects
// @access  Private (Admin only)
exports.createProject = async (req, res, next) => {
  try {
    const {
      projectName: rawProjectName,
      title,
      developer,
      developerName,
      reraProjectNumber,
      reraNumber,
      reraExpiryDate,
      launchDate,
      projectWebsite,
      projectTagline,
      city,
      locality,
      fullAddress,
      pincode,
      state,
      projectType,
      projectStatus,
      totalUnits,
      openSpacePercentage,
      towers,
      floors,
      possessionDate,
      shortDescription,
      approvalStatus,
      adminNote,
      amenities,
      vastuCompliant,
    } = req.body;

    const projectName = String(rawProjectName || title || '').trim();

    let rawRera = req.body.reraNumbers !== undefined
      ? req.body.reraNumbers
      : (reraProjectNumber !== undefined ? reraProjectNumber : reraNumber);
    let parsedReraNumbers = [];
    if (typeof rawRera === 'string') {
      try {
        const parsed = JSON.parse(rawRera);
        if (Array.isArray(parsed)) parsedReraNumbers = parsed;
        else if (parsed && typeof parsed === 'object') parsedReraNumbers = [parsed];
        else if (parsed) parsedReraNumbers = [{ reraNumber: String(parsed) }];
      } catch {
        parsedReraNumbers = rawRera.includes(',')
          ? rawRera.split(',').map((r) => ({ reraNumber: r }))
          : [{ reraNumber: rawRera }];
      }
    } else if (Array.isArray(rawRera)) {
      parsedReraNumbers = rawRera;
    } else if (rawRera && typeof rawRera === 'object') {
      parsedReraNumbers = [rawRera];
    }

    parsedReraNumbers = parsedReraNumbers
      .map((item, idx) => {
        if (typeof item === 'string') {
          const trimmed = item.trim();
          return trimmed ? { name: `Phase ${idx + 1}`, reraNumber: trimmed } : null;
        }
        if (item && typeof item === 'object') {
          const num = String(item.reraNumber || item.number || item.id || '').trim();
          if (!num) return null;
          const nm = String(item.name || item.phase || item.phaseName || '').trim();
          return { name: nm, reraNumber: num };
        }
        return null;
      })
      .filter(Boolean);

    const seenRera = new Set();
    const uniqueReraNumbers = [];
    for (const r of parsedReraNumbers) {
      if (!seenRera.has(r.reraNumber)) {
        seenRera.add(r.reraNumber);
        uniqueReraNumbers.push(r);
      }
    }

    if (!projectName || uniqueReraNumbers.length === 0 || !city || !locality) {
      return res.status(400).json({
        status: 'fail',
        message: 'Project Name, at least one RERA Registration Number, City, and Locality are required.',
      });
    }

    const effectiveReraNumber = uniqueReraNumbers[0].reraNumber;

    const submissionId = `PRJ-${Date.now().toString().slice(-6)}`;

    let devId = developer;
    let devName = developerName;
    const User = require('../../models/user.model');

    if (devId) {
      const devUser = await User.findById(devId);
      if (devUser) {
        devName = devUser.companyName || devUser.name;
      }
    } else {
      const anyBuilder = await User.findOne({ role: 'builder' });
      if (anyBuilder) {
        devId = anyBuilder._id;
        devName = devName || anyBuilder.companyName || anyBuilder.name;
      }
    }

    const resolvedCoords = await resolveCoordinatesAsync({
      city,
      locality,
      fullAddress,
      pincode,
      state,
      ...req.body,
    });

    const uploadedFiles = Array.isArray(req.files) ? req.files : [];
    const uploadedPhotoUrls = [];
    const uploadedVideoUrls = [];
    const bhkPlanUrls = {};
    let uploadedMasterPlanUrl = req.body.masterPlanUrl ? String(req.body.masterPlanUrl).trim() : '';
    let uploadedFloorPlanUrl = req.body.floorPlanUrl ? String(req.body.floorPlanUrl).trim() : '';
    let uploadedBrochureUrl = req.body.brochureUrl ? String(req.body.brochureUrl).trim() : '';

    for (const file of uploadedFiles) {
      const rawField = String(file.fieldname || '');
      const field = rawField.toLowerCase();
      if (field.startsWith('bhkplan_')) {
        const idxKey = rawField.slice('bhkPlan_'.length);
        bhkPlanUrls[idxKey] = await resolveProjectMediaUrl(req, file, 'projects/plans');
      } else if (field === 'masterplan' || field === 'masterplanurl') {
        uploadedMasterPlanUrl = await resolveProjectMediaUrl(req, file, 'projects/plans');
      } else if (field === 'floorplan' || field === 'floorplanurl') {
        uploadedFloorPlanUrl = await resolveProjectMediaUrl(req, file, 'projects/plans');
      } else if (field === 'brochure' || field === 'brochureurl') {
        uploadedBrochureUrl = await resolveProjectMediaUrl(req, file, 'projects/brochures');
      } else if (field === 'projectvideos' || field === 'videos' || (file.mimetype && file.mimetype.startsWith('video/'))) {
        uploadedVideoUrls.push(await resolveProjectMediaUrl(req, file, 'projects/videos'));
      } else {
        uploadedPhotoUrls.push(await resolveProjectMediaUrl(req, file, 'projects'));
      }
    }

    const existingBodyPhotos = Array.isArray(req.body.projectPhotos)
      ? req.body.projectPhotos
      : (Array.isArray(req.body.images) ? req.body.images : []);
    const existingBodyVideos = Array.isArray(req.body.projectVideos)
      ? req.body.projectVideos
      : (Array.isArray(req.body.videos) ? req.body.videos : []);

    // Parse amenities (JSON array or comma-separated string)
    let rawAmenities = amenities;
    if (typeof rawAmenities === 'string' && rawAmenities.trim().startsWith('[')) {
      try { rawAmenities = JSON.parse(rawAmenities); } catch (_) {}
    }
    const normalizedAmenities = Array.isArray(rawAmenities)
      ? rawAmenities.map((a) => String(a).trim()).filter(Boolean)
      : (typeof rawAmenities === 'string' && rawAmenities.trim()
          ? rawAmenities.split(',').map((a) => a.trim()).filter(Boolean)
          : []);

    // Parse bhkConfigurations
    let rawBhk = req.body.bhkConfigurations;
    if (typeof rawBhk === 'string') {
      try { rawBhk = JSON.parse(rawBhk); } catch { rawBhk = []; }
    }
    const normalizedBhkConfigs = Array.isArray(rawBhk)
      ? rawBhk
          .map((item, idx) => {
            const bhkType = String(item?.bhkType || item?.bhk || '').trim();
            if (!bhkType) return null;
            const minP = Number(item.minPrice ?? item.price) || 0;
            const maxP = Number(item.maxPrice) || minP;
            const plan =
              bhkPlanUrls[String(idx)] ||
              (item.planImage ? String(item.planImage).trim() : (item.floorPlanUrl ? String(item.floorPlanUrl).trim() : (item.floorPlan ? String(item.floorPlan).trim() : ''))) ||
              undefined;
            return {
              bhk: bhkType,
              bhkType,
              carpetArea: item.carpetArea !== '' && item.carpetArea !== undefined ? Number(item.carpetArea) : undefined,
              price: minP,
              minPrice: minP,
              maxPrice: maxP,
              priceRangeText: String(item.priceRangeText || '').trim(),
              availableUnits: Number(item.availableUnits) || 0,
              planImage: plan,
              floorPlan: plan,
              floorPlanUrl: plan,
            };
          })
          .filter(Boolean)
      : [];

    // Parse nearbyLandmarks
    let rawLandmarks = req.body.nearbyLandmarks;
    if (typeof rawLandmarks === 'string') {
      try { rawLandmarks = JSON.parse(rawLandmarks); } catch { rawLandmarks = []; }
    }
    const normalizedLandmarks = Array.isArray(rawLandmarks)
      ? rawLandmarks
          .map((lm) => {
            const locationName = String(lm?.locationName || lm?.name || '').trim();
            const distance = String(lm?.distance || '').trim();
            return locationName ? { locationName, distance } : null;
          })
          .filter(Boolean)
      : [];

    const effectiveStatus = approvalStatus || 'approved';

    const newProject = await Project.create({
      submissionId,
      projectName,
      developer: devId,
      developerName: devName || 'Registered Developer',
      reraProjectNumber: effectiveReraNumber,
      reraNumbers: uniqueReraNumbers,
      reraExpiryDate: reraExpiryDate ? String(reraExpiryDate).trim() : '',
      launchDate: launchDate ? String(launchDate).trim() : '',
      projectWebsite: projectWebsite ? String(projectWebsite).trim() : '',
      projectTagline: projectTagline ? String(projectTagline).trim() : '',
      city: String(city).trim(),
      state: String(state || '').trim(),
      locality: String(locality).trim(),
      fullAddress: String(fullAddress || `${locality}, ${city}`).trim(),
      pincode: String(pincode || '122001').trim(),
      location: {
        type: 'Point',
        coordinates: resolvedCoords,
      },
      projectType: projectType || 'Residential',
      projectStatus: projectStatus || 'Under Construction',
      totalUnits: Number(totalUnits) || 0,
      openSpacePercentage: Number(openSpacePercentage) || 0,
      towers: towers !== undefined && towers !== '' ? Number(towers) : 1,
      floors: floors ? String(floors).trim() : '',
      bhkConfigurations: normalizedBhkConfigs,
      loanApproved: req.body.loanApproved === true || req.body.loanApproved === 'true',
      ocReceived: req.body.ocReceived === true || req.body.ocReceived === 'true',
      ccReceived: req.body.ccReceived === true || req.body.ccReceived === 'true',
      possessionDate: possessionDate ? String(possessionDate).trim() : 'Dec 2026',
      shortDescription: String(shortDescription || req.body.description || '').trim(),
      description: String(req.body.description || shortDescription || '').trim(),
      adminNote: adminNote ? String(adminNote).trim() : '',
      amenities: normalizedAmenities,
      nearbyLandmarks: normalizedLandmarks,
      vastuCompliant: vastuCompliant === true || vastuCompliant === 'true',
      projectPhotos: [...existingBodyPhotos, ...uploadedPhotoUrls],
      projectVideos: [...existingBodyVideos, ...uploadedVideoUrls],
      masterPlanUrl: uploadedMasterPlanUrl || undefined,
      floorPlanUrl: uploadedFloorPlanUrl || undefined,
      brochureUrl: uploadedBrochureUrl || undefined,
      approvalStatus: effectiveStatus,
      isLive: effectiveStatus === 'approved',
    });

    await newProject.populate('developer', 'name companyName email phone reraNumber builderDocs isVerified');

    res.status(201).json({
      status: 'success',
      message: 'Developer project created successfully.',
      data: {
        project: newProject,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update developer project details by Admin
// @route   PUT /api/admin/projects/:id OR PATCH /api/admin/projects/:id
// @access  Private (Admin only)
exports.updateProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) {
      return res.status(404).json({
        status: 'fail',
        message: 'No project found with that ID.',
      });
    }

    const {
      title,
      projectName,
      description,
      shortDescription,
      city,
      locality,
      fullAddress,
      pincode,
      state,
      projectType,
      projectStatus,
      price,
      developer,
      developerName,
      towers,
      floors,
      totalUnits,
      openSpacePercentage,
      projectPhotos,
      projectVideos,
      images,
      videos,
      possessionDate,
      reraProjectNumber,
      reraNumber,
      reraNumbers,
      reraExpiryDate,
      launchDate,
      projectWebsite,
      projectTagline,
      bhkConfigurations,
      nearbyLandmarks,
      vastuCompliant,
      amenities,
      adminNote,
      approvalStatus,
      developerPhone,
      developerEmail,
    } = req.body;

    if (projectName || title) project.projectName = projectName || title;
    if (developer) {
      const devUser = await User.findById(developer);
      if (devUser) {
        project.developer = devUser._id;
        project.developerName = devUser.companyName || devUser.name;
      }
    }
    if (description !== undefined) {
      project.description = String(description || '').trim();
      if (!project.shortDescription) project.shortDescription = project.description;
    }
    if (shortDescription !== undefined) {
      project.shortDescription = String(shortDescription || '').trim();
      if (!project.description) project.description = project.shortDescription;
    }
    if (city !== undefined) project.city = String(city).trim();
    if (state !== undefined) project.state = String(state || '').trim();
    if (locality !== undefined) project.locality = String(locality).trim();
    if (fullAddress !== undefined) project.fullAddress = String(fullAddress).trim();
    if (pincode !== undefined) project.pincode = String(pincode).trim();
    if (projectType) project.projectType = projectType;
    for (const field of ['loanApproved', 'ocReceived', 'ccReceived']) {
      if (req.body[field] !== undefined) project[field] = req.body[field] === true || req.body[field] === 'true';
    }
    if (possessionDate !== undefined) project.possessionDate = String(possessionDate).trim();
    if (reraExpiryDate !== undefined) project.reraExpiryDate = String(reraExpiryDate).trim();
    if (launchDate !== undefined) project.launchDate = String(launchDate).trim();
    if (projectWebsite !== undefined) project.projectWebsite = String(projectWebsite).trim();
    if (projectTagline !== undefined) project.projectTagline = String(projectTagline).trim();
    if (adminNote !== undefined) project.adminNote = String(adminNote || '').trim();
    if (vastuCompliant !== undefined) {
      project.vastuCompliant = vastuCompliant === true || vastuCompliant === 'true';
    }
    if (openSpacePercentage !== undefined && openSpacePercentage !== '') {
      project.openSpacePercentage = Number(openSpacePercentage) || 0;
    }

    // Multiple RERA Numbers support
    if (reraNumbers !== undefined || reraProjectNumber || reraNumber) {
      let rawRera = reraNumbers !== undefined ? reraNumbers : (reraProjectNumber || reraNumber);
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
            : [{ reraNumber: rawRera }];
        }
      } else if (Array.isArray(rawRera)) {
        parsedRera = rawRera;
      }
      const normalizedReras = parsedRera
        .map((item, idx) => {
          if (typeof item === 'string') {
            const t = item.trim();
            return t ? { name: `Phase ${idx + 1}`, reraNumber: t } : null;
          }
          const num = String(item?.reraNumber || item?.number || '').trim();
          if (!num) return null;
          return { name: String(item?.name || `Phase ${idx + 1}`).trim(), reraNumber: num };
        })
        .filter(Boolean);
      if (normalizedReras.length > 0) {
        project.reraNumbers = normalizedReras;
        project.reraProjectNumber = normalizedReras[0].reraNumber;
      }
    }

    // Amenities (JSON array or comma-separated)
    if (amenities !== undefined) {
      let rawAmenities = amenities;
      if (typeof rawAmenities === 'string' && rawAmenities.trim().startsWith('[')) {
        try { rawAmenities = JSON.parse(rawAmenities); } catch (_) {}
      }
      project.amenities = Array.isArray(rawAmenities)
        ? rawAmenities.map((s) => String(s).trim()).filter(Boolean)
        : String(rawAmenities || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);
    }

    // BHK Configurations (retain existing plan URLs; newly uploaded bhkPlan_<idx> files are merged below)
    if (bhkConfigurations !== undefined) {
      let rawBhk = bhkConfigurations;
      if (typeof rawBhk === 'string') {
        try { rawBhk = JSON.parse(rawBhk); } catch { rawBhk = []; }
      }
      if (Array.isArray(rawBhk)) {
        project.bhkConfigurations = rawBhk
          .map((item) => {
            const bhkType = String(item?.bhkType || item?.bhk || '').trim();
            if (!bhkType) return null;
            const minP = Number(item.minPrice ?? item.price) || 0;
            const maxP = Number(item.maxPrice) || minP;
            const plan =
              (item.planImage ? String(item.planImage).trim() : (item.floorPlanUrl ? String(item.floorPlanUrl).trim() : (item.floorPlan ? String(item.floorPlan).trim() : ''))) ||
              undefined;
            return {
              bhk: bhkType,
              bhkType,
              carpetArea: item.carpetArea !== '' && item.carpetArea !== undefined ? Number(item.carpetArea) : undefined,
              price: minP,
              minPrice: minP,
              maxPrice: maxP,
              priceRangeText: String(item.priceRangeText || '').trim(),
              availableUnits: Number(item.availableUnits) || 0,
              planImage: plan,
              floorPlan: plan,
              floorPlanUrl: plan,
            };
          })
          .filter(Boolean);
      }
    }

    // Top-level price edit fallback (e.g. from Property Verification drawer/modal)
    if (price !== undefined && bhkConfigurations === undefined) {
      const numericPrice = Number(price);
      if (!isNaN(numericPrice) && numericPrice >= 0) {
        if (Array.isArray(project.bhkConfigurations) && project.bhkConfigurations.length > 0) {
          const prevMin = Number(project.bhkConfigurations[0].minPrice ?? project.bhkConfigurations[0].price) || 0;
          const prevMax = Number(project.bhkConfigurations[0].maxPrice) || 0;
          project.bhkConfigurations[0].minPrice = numericPrice;
          project.bhkConfigurations[0].price = numericPrice;
          if (!prevMax || prevMax === prevMin || prevMax < numericPrice) {
            project.bhkConfigurations[0].maxPrice = numericPrice;
          }
          project.markModified('bhkConfigurations');
        } else if (numericPrice > 0) {
          project.bhkConfigurations = [
            {
              bhk: 'Standard',
              bhkType: 'Standard',
              price: numericPrice,
              minPrice: numericPrice,
              maxPrice: numericPrice,
              priceRangeText: '',
              availableUnits: 0,
            },
          ];
        }
      }
    }

    // Nearby Landmarks
    if (nearbyLandmarks !== undefined) {
      let rawLandmarks = nearbyLandmarks;
      if (typeof rawLandmarks === 'string') {
        try { rawLandmarks = JSON.parse(rawLandmarks); } catch { rawLandmarks = []; }
      }
      if (Array.isArray(rawLandmarks)) {
        project.nearbyLandmarks = rawLandmarks
          .map((lm) => {
            const locationName = String(lm?.locationName || lm?.name || '').trim();
            const distance = String(lm?.distance || '').trim();
            return locationName ? { locationName, distance } : null;
          })
          .filter(Boolean);
      }
    }

    if (projectStatus) {
      const lower = String(projectStatus).toLowerCase().trim();
      if (lower === 'ready to move') project.projectStatus = 'Ready to Move';
      else if (lower === 'new launch') project.projectStatus = 'New Launch';
      else project.projectStatus = 'Under Construction';
    }
    if (developerName) project.developerName = developerName;
    if (towers !== undefined && towers !== '') project.towers = Number(towers);
    if (floors !== undefined) project.floors = String(floors);
    if (totalUnits !== undefined && totalUnits !== '') project.totalUnits = Number(totalUnits);
    if (approvalStatus && ['approved', 'pending', 'rejected'].includes(approvalStatus)) {
      project.approvalStatus = approvalStatus;
      project.isLive = approvalStatus === 'approved';
    }

    // Update developer user record if developer is populated and details are provided
    if (project.developer && (developerName || developerPhone || developerEmail)) {
      const devUpdate = {};
      if (developerName) devUpdate.companyName = developerName.trim();
      if (developerPhone) devUpdate.phone = developerPhone.trim();
      if (developerEmail) devUpdate.email = developerEmail.trim();
      try {
        await User.findByIdAndUpdate(project.developer, devUpdate);
      } catch (dErr) {
        console.warn('Could not update developer contact info:', dErr.message);
      }
    }

    // Handle uploaded files + existing retained URLs
    const uploadedFiles = Array.isArray(req.files) ? req.files : [];
    const newUploadedPhotos = [];
    const newUploadedVideos = [];
    for (const file of uploadedFiles) {
      const rawField = String(file.fieldname || '');
      const field = rawField.toLowerCase();
      if (field.startsWith('bhkplan_')) {
        const idx = parseInt(rawField.slice('bhkPlan_'.length), 10);
        const planUrl = await resolveProjectMediaUrl(req, file, 'projects/plans');
        if (!isNaN(idx) && Array.isArray(project.bhkConfigurations) && project.bhkConfigurations[idx]) {
          project.bhkConfigurations[idx].planImage = planUrl;
          project.bhkConfigurations[idx].floorPlan = planUrl;
          project.bhkConfigurations[idx].floorPlanUrl = planUrl;
        }
      } else if (field === 'masterplan' || field === 'masterplanurl') {
        project.masterPlanUrl = await resolveProjectMediaUrl(req, file, 'projects/plans');
      } else if (field === 'floorplan' || field === 'floorplanurl') {
        project.floorPlanUrl = await resolveProjectMediaUrl(req, file, 'projects/plans');
      } else if (field === 'brochure' || field === 'brochureurl') {
        project.brochureUrl = await resolveProjectMediaUrl(req, file, 'projects/brochures');
      } else if (field === 'projectvideos' || field === 'videos' || (file.mimetype && file.mimetype.startsWith('video/'))) {
        newUploadedVideos.push(await resolveProjectMediaUrl(req, file, 'projects/videos'));
      } else {
        newUploadedPhotos.push(await resolveProjectMediaUrl(req, file, 'projects'));
      }
    }

    if (req.body.masterPlanUrl !== undefined && !uploadedFiles.some((f) => String(f.fieldname || '').toLowerCase().includes('masterplan'))) {
      project.masterPlanUrl = String(req.body.masterPlanUrl || '').trim() || undefined;
    }
    if (req.body.floorPlanUrl !== undefined && !uploadedFiles.some((f) => String(f.fieldname || '').toLowerCase().includes('floorplan'))) {
      project.floorPlanUrl = String(req.body.floorPlanUrl || '').trim() || undefined;
    }
    if (req.body.brochureUrl !== undefined && !uploadedFiles.some((f) => String(f.fieldname || '').toLowerCase().includes('brochure'))) {
      project.brochureUrl = String(req.body.brochureUrl || '').trim() || undefined;
    }

    if (req.body.existingPhotos !== undefined) {
      let keptPhotos = [];
      try { keptPhotos = JSON.parse(req.body.existingPhotos); } catch { keptPhotos = []; }
      project.projectPhotos = [...(Array.isArray(keptPhotos) ? keptPhotos : []), ...newUploadedPhotos];
    } else if (projectPhotos !== undefined || images !== undefined) {
      const basePhotos = Array.isArray(projectPhotos) ? projectPhotos : (Array.isArray(images) ? images : []);
      project.projectPhotos = [...basePhotos, ...newUploadedPhotos];
    } else if (newUploadedPhotos.length > 0) {
      project.projectPhotos = [...(project.projectPhotos || []), ...newUploadedPhotos];
    }

    if (req.body.existingVideos !== undefined) {
      let keptVideos = [];
      try { keptVideos = JSON.parse(req.body.existingVideos); } catch { keptVideos = []; }
      project.projectVideos = [...(Array.isArray(keptVideos) ? keptVideos : []), ...newUploadedVideos];
    } else if (projectVideos !== undefined || videos !== undefined) {
      const baseVideos = Array.isArray(projectVideos) ? projectVideos : (Array.isArray(videos) ? videos : []);
      project.projectVideos = [...baseVideos, ...newUploadedVideos];
    } else if (newUploadedVideos.length > 0) {
      project.projectVideos = [...(project.projectVideos || []), ...newUploadedVideos];
    }
    if (
      req.body.longitude !== undefined ||
      req.body.latitude !== undefined ||
      req.body.lng !== undefined ||
      req.body.lat !== undefined ||
      req.body.location !== undefined ||
      city !== undefined ||
      locality !== undefined ||
      fullAddress !== undefined
    ) {
      const merged = { ...project.toObject(), ...req.body };
      const resolvedCoords = await resolveCoordinatesAsync(merged);
      project.location = {
        type: 'Point',
        coordinates: resolvedCoords,
      };
    }

    await project.save();
    const populated = await Project.findById(project._id).populate('developer', 'name companyName email phone');

    res.status(200).json({
      status: 'success',
      message: 'Developer project updated successfully.',
      data: {
        project: populated || project,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete developer project from platform
// @route   DELETE /api/admin/projects/:id
// @access  Private (Admin only)
exports.deleteProject = async (req, res, next) => {
  try {
    const project = await Project.findByIdAndDelete(req.params.id);

    if (!project) {
      return res.status(404).json({
        status: 'fail',
        message: 'No project found with that ID.',
      });
    }

    await DeveloperEnquiry.deleteMany({ project: project._id });

    res.status(200).json({
      status: 'success',
      message: 'Developer project deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update project investment score (Admin Baseline / Override)
// @route   PUT /api/admin/projects/:id/investment-score
// @access  Private (Admin only)
exports.updateInvestmentScore = async (req, res, next) => {
  try {
    const { id } = req.params;
    const project = await Project.findById(id);

    if (!project) {
      return res.status(404).json({
        status: 'fail',
        message: 'No project found with that ID.',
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

    const totalVotes = req.body.totalVotes !== undefined
      ? Number(req.body.totalVotes)
      : (project.investmentScore?.totalVotes || 0);

    const investmentScore = {
      overall,
      grade,
      totalVotes,
      metrics,
      updatedAt: new Date(),
    };

    const updatedProject = await Project.findByIdAndUpdate(
      req.params.id,
      { investmentScore },
      { new: true, runValidators: true }
    );

    res.status(200).json({
      status: 'success',
      message: 'Project investment score updated successfully.',
      data: {
        investmentScore: updatedProject.investmentScore,
        project: updatedProject,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get project investment score
// @route   GET /api/admin/projects/:id/investment-score
// @access  Private (Admin only)
exports.getInvestmentScore = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id).select('projectName investmentScore developer developerName city locality');

    if (!project) {
      return res.status(404).json({
        status: 'fail',
        message: 'No project found with that ID.',
      });
    }

    res.status(200).json({
      status: 'success',
      data: {
        investmentScore: project.investmentScore,
        projectName: project.projectName,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Instantly toggle Sold Out status on a developer project by Admin
// @route   PATCH /api/admin/projects/:id/toggle-sold
// @access  Private (Admin only)
exports.toggleSoldStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { isSold, notes } = req.body;

    const project = await Project.findById(id).populate('developer', 'name companyName email phone');
    if (!project) {
      return res.status(404).json({
        status: 'fail',
        message: 'No project found with that ID.',
      });
    }

    const targetSold = isSold !== undefined ? (isSold === true || isSold === 'true') : !project.isSold;

    project.isSold = targetSold;
    project.saleStatus = targetSold ? 'sold' : 'available';
    if (project.approvalStatus === 'approved') {
      project.isLive = true;
    }
    if (targetSold) {
      project.soldMarkedAt = new Date();
      project.soldByAdmin = req.admin?._id;
      project.saleNotes = notes || 'Project marked as Sold Out by Admin';
    } else {
      project.saleNotes = notes || 'Project relisted as Available by Admin';
    }

    await project.save();

    // Send notification to Developer
    try {
      const Notification = require('../../models/notification.model');
      if (project.developer && (project.developer._id || project.developer)) {
        await Notification.create({
          recipient: project.developer._id || project.developer,
          title: targetSold ? 'Project Marked as Sold Out 🏷️' : 'Project Relisted as Available 🏗️',
          message: targetSold
            ? `Your project "${project.projectName}" has been marked as Sold Out by admin.`
            : `Your project "${project.projectName}" has been relisted as available on GharMB.`,
          type: 'verification',
          metadata: {
            projectId: project._id,
            submissionId: project.submissionId,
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
        ? `Project "${project.projectName}" marked as Sold Out.`
        : `Project "${project.projectName}" relisted as Available.`,
      data: {
        project,
        isSold: project.isSold,
        saleStatus: project.saleStatus,
      },
    });
  } catch (error) {
    next(error);
  }
};




