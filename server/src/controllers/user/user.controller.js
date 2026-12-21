/**
 * App User Controller
 * Manages user profile retrievals, profile edits, Agent & Developer registrations, and verification uploads.
 */

const User = require('../../models/user.model');
const jwt = require('jsonwebtoken');

// Helper to normalize phone numbers (+91XXXXXXXXXX)
const normalizePhone = (phone) => {
  if (!phone) return '';
  let cleaned = phone.toString().replace(/[\s\-\(\)]/g, '');
  if (!cleaned.startsWith('+')) {
    if (cleaned.length === 10) {
      cleaned = '+91' + cleaned;
    } else if (cleaned.length === 12 && cleaned.startsWith('91')) {
      cleaned = '+' + cleaned;
    } else {
      cleaned = '+' + cleaned;
    }
  }
  return cleaned;
};

const firebaseStorageService = require('../../services/firebaseStorage.service');

/// Helper to construct full public URL for uploaded files (Firebase Storage with local fallback)
const resolveFileUrl = async (req, file, folder = 'users') => {
  if (firebaseStorageService.isConfigured()) {
    try {
      const url = await firebaseStorageService.resolveFileUrl(req, file, folder);
      if (url) return url;
    } catch (_) {}
  }
  const protocol = req.protocol;
  const host = req.get('host');
  const filename = file.filename || file;
  return `${protocol}://${host}/uploads/${filename}`;
};

const getFileUrl = (req, filename) => {
  const protocol = req.protocol;
  const host = req.get('host');
  return `${protocol}://${host}/uploads/${filename}`;
};

const { computeVerificationDetails } = require('../../utils/verification.helper');

// Sign JWT helper function
const signToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET || 'gharmb_secret_key_2026', {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

// @desc    Get current user profile
// @route   GET /api/user/users/me
// @access  Private
exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    const targetUser = user || req.user;
    const verification = computeVerificationDetails(targetUser);

    // Compute owner ratings across all their properties
    let ownerRating = Number(targetUser.rating) || 0;
    let ownerReviewCount = Number(targetUser.reviewCount) || 0;
    let recentReviews = [];
    const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

    try {
      const PropertyReview = require('../../models/property-review.model');
      const reviews = await PropertyReview.find({ owner: targetUser._id })
        .populate('reviewer', 'name profilePicture phone role')
        .populate('property', 'title propertyType city locality price photos submissionId')
        .sort({ createdAt: -1 });

      if (reviews.length > 0) {
        ownerReviewCount = reviews.length;
        let sumRating = 0;
        reviews.forEach((r) => {
          const star = Math.round(Number(r.rating) || 0);
          if (breakdown[star] !== undefined) breakdown[star]++;
          sumRating += Number(r.rating) || 0;
        });
        ownerRating = Math.round((sumRating / ownerReviewCount) * 10) / 10;
        recentReviews = reviews.slice(0, 5);
      }
    } catch (rErr) {
      console.error('Error fetching owner ratings in getMe:', rErr.message);
    }

    const userObj = targetUser.toObject ? targetUser.toObject({ virtuals: true }) : { ...targetUser };
    userObj.rating = ownerRating;
    userObj.reviewCount = ownerReviewCount;
    userObj.reviewsCount = ownerReviewCount;
    userObj.averageRating = ownerRating;
    userObj.ratings = {
      averageRating: ownerRating,
      totalReviews: ownerReviewCount,
      breakdown,
      recentReviews,
    };

    res.status(200).json({
      status: 'success',
      data: {
        user: userObj,
        verification,
        ratings: {
          averageRating: ownerRating,
          totalReviews: ownerReviewCount,
          rating: ownerRating,
          reviewsCount: ownerReviewCount,
          breakdown,
          recentReviews,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get current user verification status (Agent, Builder, Owner, Buyer, etc.)
// @route   GET /api/user/users/verification-status
//          GET /api/users/verification-status
// @access  Private
exports.getVerificationStatus = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found.',
      });
    }

    const verification = computeVerificationDetails(user);

    res.status(200).json({
      status: 'success',
      data: {
        ...verification,
        user: {
          id: user._id,
          name: user.name,
          email: user.email || null,
          phone: user.phone || null,
          role: user.role || null,
          profilePicture: user.profilePicture || null,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.computeVerificationDetails = computeVerificationDetails;

// @desc    Update current user profile
// @route   PATCH /api/user/users/update-me
// @access  Private
exports.updateMe = async (req, res, next) => {
  try {
    const { name, phone, address, latitude, longitude } = req.body;

    let profilePicture = req.body.profilePicture;

    // Handle file upload via form-data
    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        const fileUrl = await resolveFileUrl(req, file, 'users/avatars');
        const fieldname = (file.fieldname || '').toLowerCase();
        if (fieldname.includes('profile') || fieldname.includes('photo') || fieldname.includes('avatar') || fieldname === 'image') {
          profilePicture = fileUrl;
        }
      }
    }

    const updateData = {};
    if (name) updateData.name = name;
    if (phone) {
      const normalizedPhone = normalizePhone(phone);
      // Check phone uniqueness
      const existingUser = await User.findOne({
        phone: normalizedPhone,
        _id: { $ne: req.user._id },
      });
      if (existingUser) {
        return res.status(400).json({
          status: 'fail',
          message: 'This mobile number is already registered with another account.',
        });
      }
      updateData.phone = normalizedPhone;
    }

    if (profilePicture) updateData.profilePicture = profilePicture;
    if (address) {
      updateData.address = typeof address === 'string' ? { formattedAddress: address } : address;
    }
    if (latitude && longitude) {
      updateData.location = {
        type: 'Point',
        coordinates: [Number(longitude), Number(latitude)],
      };
    }

    const rawAdminNote = req.body.adminNote !== undefined
      ? req.body.adminNote
      : (req.body.note !== undefined
          ? req.body.note
          : (req.body.noteForAdmin !== undefined
              ? req.body.noteForAdmin
              : req.body.privateNote));
    if (rawAdminNote !== undefined) {
      updateData.adminNote = String(rawAdminNote || '').trim();
    }

    // Check if basic info is now complete
    const effectivePhone = updateData.phone || req.user.phone;
    const effectiveAddress = updateData.address || req.user.address;
    if (effectivePhone && (effectiveAddress?.formattedAddress || effectiveAddress?.city || effectiveAddress?.street)) {
      updateData.isBasicInfoCompleted = true;
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      updateData,
      { new: true, runValidators: true }
    );

    const token = signToken(updatedUser._id, updatedUser.role);

    res.status(200).json({
      status: 'success',
      token,
      isBasicInfoCompleted: updatedUser.isBasicInfoCompleted || false,
      isOnboardingCompleted: updatedUser.isOnboardingCompleted || false,
      nextScreen: updatedUser.isOnboardingCompleted ? 'dashboard' : (updatedUser.isBasicInfoCompleted ? 'role_selection' : 'basic_info'),
      data: {
        user: updatedUser,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Register as Real Estate Agent / Broker (Full Name, Mobile Number, RERA Registration & Docs Submission)
// @route   POST /api/user/users/register-agent
// @access  Private
exports.registerAgent = async (req, res, next) => {
  try {
    const {
      name,
      phone,
      mobileNumber,
      reraNumber,
      experience,
      cityOfOperation,
    } = req.body;

    let reraCertificate = req.body.reraCertificate || '';
    let aadhaarCard = req.body.aadhaarCard || '';
    let profilePhoto = req.body.profilePhoto || '';

    // Handle files uploaded via FormData (multipart/form-data)
    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        const fileUrl = await resolveFileUrl(req, file, 'agents');
        const fieldname = (file.fieldname || '').toLowerCase();
        if (fieldname.includes('rera') || fieldname === 'reracertificate') {
          reraCertificate = fileUrl;
        } else if (fieldname.includes('aadhaar') || fieldname.includes('aadhar') || fieldname === 'aadhaarcard') {
          aadhaarCard = fileUrl;
        } else if (fieldname.includes('profile') || fieldname.includes('photo') || fieldname === 'profilephoto') {
          profilePhoto = fileUrl;
        }
      }
    }

    if (!reraNumber || !cityOfOperation) {
      return res.status(400).json({
        status: 'fail',
        message: 'Please provide RERA registration number and city of operation.',
      });
    }

    // 1. Strict RERA Number Uniqueness Check
    const existingRera = await User.findOne({
      reraNumber,
      _id: { $ne: req.user._id },
    });
    if (existingRera) {
      return res.status(400).json({
        status: 'fail',
        message: 'An agent or developer with this RERA registration number is already registered.',
      });
    }

    const currentUser = await User.findById(req.user._id);
    const existingDocs = currentUser?.verificationDocs || {};

    const updateData = {
      role: 'agent',
      reraNumber,
      experience: experience || currentUser?.experience || '1-3 yrs',
      cityOfOperation,
      verificationDocs: {
        reraCertificate: reraCertificate || existingDocs.reraCertificate || '',
        aadhaarCard: aadhaarCard || existingDocs.aadhaarCard || '',
        profilePhoto: profilePhoto || existingDocs.profilePhoto || '',
      },
      agentVerificationStatus: 'pending',
      isVerified: false,
    };

    const rawAgentAdminNote = req.body.adminNote !== undefined
      ? req.body.adminNote
      : (req.body.note !== undefined
          ? req.body.note
          : (req.body.noteForAdmin !== undefined
              ? req.body.noteForAdmin
              : req.body.privateNote));
    if (rawAgentAdminNote !== undefined) {
      updateData.adminNote = String(rawAgentAdminNote || '').trim();
    }

    if (profilePhoto) {
      updateData.profilePicture = profilePhoto;
    }

    if (name) updateData.name = name;

    // 2. Strict Mobile Number Uniqueness Check
    const phoneInput = phone || mobileNumber;
    if (phoneInput) {
      const normalizedPhone = normalizePhone(phoneInput);
      if (normalizedPhone !== currentUser.phone) {
        const existingPhoneUser = await User.findOne({
          phone: normalizedPhone,
          _id: { $ne: req.user._id },
        });
        if (existingPhoneUser) {
          return res.status(400).json({
            status: 'fail',
            message: 'This mobile number is already registered with another account.',
          });
        }
        updateData.phone = normalizedPhone;
      }
    }

    const user = await User.findByIdAndUpdate(req.user._id, updateData, {
      new: true,
      runValidators: true,
    });

    // Notify administrators about the pending agent verification
    try {
      const Admin = require('../../models/admin.model');
      const Notification = require('../../models/notification.model');
      const admins = await Admin.find().select('_id');
      const targetRecipients = admins.length > 0 ? admins.map((a) => a._id) : [null];

      const notificationsData = targetRecipients.map((adminId) => ({
        recipient: adminId,
        forAdmin: true,
        sender: user._id,
        title: 'New Agent Verification Pending',
        message: `Agent ${user.name} (${user.cityOfOperation || 'India'}) has submitted RERA credentials (${user.reraNumber}) for review.`,
        type: 'verification',
        isRead: false,
        metadata: {
          agentId: user._id,
          customLink: `/admin/agents?agentId=${user._id}`,
          clientDetails: {
            name: user.name,
            phone: user.phone,
            email: user.email,
          },
          reraNumber: user.reraNumber,
        },
      }));
      await Notification.insertMany(notificationsData);
    } catch (notifErr) {
      console.error('Error creating admin notification for agent registration:', notifErr);
    }

    // Issue fresh JWT token with updated 'agent' role
    const token = signToken(user._id, user.role);

    res.status(200).json({
      status: 'success',
      message: 'Agent registration & verification documents submitted successfully! Admin will review within 24-48 hours.',
      token,
      data: {
        user: {
          id: user._id,
          name: user.name,
          phone: user.phone,
          role: user.role,
          reraNumber: user.reraNumber,
          experience: user.experience,
          cityOfOperation: user.cityOfOperation,
          verificationDocs: user.verificationDocs,
          agentVerificationStatus: user.agentVerificationStatus,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Register as Developer / Builder (Company Name, Full Name, Phone, RERA, PAN & Logo Submission)
// @route   POST /api/user/users/register-developer
// @access  Private
exports.registerDeveloper = async (req, res, next) => {
  try {
    const {
      name,
      phone,
      mobileNumber,
      companyName,
      reraNumber,
      gstNumber,
      yearsInBusiness,
      cityOfOperation,
      bio,
      unitsDelivered,
    } = req.body;

    let reraCertificate = req.body.reraCertificate;
    let panCard = req.body.panCard;
    let companyLogo = req.body.companyLogo;

    // Parse boolean fields from multipart/form-data or JSON
    const isIsoCertified = req.body.isIsoCertified === true || req.body.isIsoCertified === 'true';
    const submitForVerification = req.body.submitForVerification === true || req.body.submitForVerification === 'true';

    // Handle files uploaded via FormData (multipart/form-data)
    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        const fileUrl = await resolveFileUrl(req, file, 'developers');
        const fieldname = (file.fieldname || '').toLowerCase();
        if (fieldname.includes('rera')) {
          reraCertificate = fileUrl;
        } else if (fieldname.includes('logo') || fieldname.includes('avatar') || fieldname.includes('photo')) {
          companyLogo = fileUrl;
        } else if (fieldname.includes('pan')) {
          panCard = fileUrl;
        }
      }
    }

    const currentUser = await User.findById(req.user._id);
    if (!currentUser) {
      return res.status(404).json({
        status: 'fail',
        message: 'User not found.',
      });
    }

    const updateData = {
      role: 'builder',
    };

    // Update name if provided
    if (name) updateData.name = name;

    // Strict Mobile Number Uniqueness Check (only if different phone provided)
    const phoneInput = phone || mobileNumber;
    if (phoneInput) {
      const normalizedPhone = normalizePhone(phoneInput);
      if (normalizedPhone !== currentUser.phone) {
        const existingPhoneUser = await User.findOne({
          phone: normalizedPhone,
          _id: { $ne: req.user._id },
        });
        if (existingPhoneUser) {
          return res.status(400).json({
            status: 'fail',
            message: 'This mobile number is already registered with another account.',
          });
        }
        updateData.phone = normalizedPhone;
      }
    }

    // Update Step 1 details
    if (companyName !== undefined) updateData.companyName = companyName;
    
    // Strict RERA Number Uniqueness Check (only if different RERA provided)
    if (reraNumber !== undefined) {
      if (reraNumber && reraNumber !== currentUser.reraNumber) {
        const existingRera = await User.findOne({
          reraNumber,
          _id: { $ne: req.user._id },
        });
        if (existingRera) {
          return res.status(400).json({
            status: 'fail',
            message: 'A developer or agent with this RERA registration number is already registered.',
          });
        }
      }
      updateData.reraNumber = reraNumber;
    }
    if (gstNumber !== undefined) updateData.gstNumber = gstNumber;
    if (yearsInBusiness !== undefined) updateData.yearsInBusiness = yearsInBusiness;
    if (cityOfOperation !== undefined) updateData.cityOfOperation = cityOfOperation;

    // Update Step 2 details (documents)
    const existingDocs = currentUser.builderDocs || {};
    updateData.builderDocs = {
      reraCertificate: reraCertificate !== undefined ? reraCertificate : (existingDocs.reraCertificate || ''),
      panCard: panCard !== undefined ? panCard : (existingDocs.panCard || ''),
      companyLogo: companyLogo !== undefined ? companyLogo : (existingDocs.companyLogo || ''),
    };

    if (companyLogo) {
      updateData.profilePicture = companyLogo;
    }

    // Update Step 3 details (business profile)
    if (bio !== undefined) updateData.bio = bio;
    if (unitsDelivered !== undefined) updateData.unitsDelivered = unitsDelivered;
    updateData.isIsoCertified = isIsoCertified;

    const rawDevAdminNote = req.body.adminNote !== undefined
      ? req.body.adminNote
      : (req.body.note !== undefined
          ? req.body.note
          : (req.body.noteForAdmin !== undefined
              ? req.body.noteForAdmin
              : req.body.privateNote));
    if (rawDevAdminNote !== undefined) {
      updateData.adminNote = String(rawDevAdminNote || '').trim();
    }

    // If submitForVerification is true, run complete validation
    if (submitForVerification) {
      const finalCompanyName = companyName !== undefined ? companyName : currentUser.companyName;
      const finalReraNumber = reraNumber !== undefined ? reraNumber : currentUser.reraNumber;
      const finalCityOfOperation = cityOfOperation !== undefined ? cityOfOperation : currentUser.cityOfOperation;
      const finalReraCert = updateData.builderDocs.reraCertificate || existingDocs.reraCertificate;
      const finalPanCard = updateData.builderDocs.panCard || existingDocs.panCard;

      if (!finalCompanyName || !finalReraNumber || !finalCityOfOperation) {
        return res.status(400).json({
          status: 'fail',
          message: 'Please provide company name, RERA registration number, and city of operation.',
        });
      }

      if (!finalReraCert || !finalPanCard) {
        return res.status(400).json({
          status: 'fail',
          message: 'Please upload all required verification documents: RERA certificate and PAN card.',
        });
      }

      updateData.builderVerificationStatus = 'pending';
      updateData.isVerified = false;
    } else {
      // Just saving a draft, retain current status or set to 'unverified'
      updateData.builderVerificationStatus = currentUser.builderVerificationStatus || 'unverified';
    }

    const user = await User.findByIdAndUpdate(req.user._id, updateData, {
      new: true,
      runValidators: true,
    });

    // Notify administrators if submitted for verification
    if (submitForVerification) {
      try {
        const Admin = require('../../models/admin.model');
        const Notification = require('../../models/notification.model');
        const admins = await Admin.find().select('_id');
        if (admins.length > 0) {
          const notificationsData = admins.map((admin) => ({
            recipient: admin._id,
            title: 'New Developer Verification Pending',
            message: `Developer ${user.companyName || user.name} (${user.cityOfOperation || 'India'}) has submitted company documents for review.`,
            type: 'verification',
            isRead: false,
          }));
          await Notification.insertMany(notificationsData);
        }
      } catch (notifErr) {
        console.error('Error creating admin notification for developer registration:', notifErr);
      }
    }

    // Issue fresh JWT token with updated 'builder' role
    const token = signToken(user._id, user.role);

    res.status(200).json({
      status: 'success',
      message: submitForVerification
        ? 'Developer registration & company documents submitted successfully! Admin will review within 24-48 hours.'
        : 'Developer registration draft saved successfully.',
      token,
      data: {
        user: {
          id: user._id,
          name: user.name,
          companyName: user.companyName,
          phone: user.phone,
          role: user.role,
          reraNumber: user.reraNumber,
          gstNumber: user.gstNumber,
          yearsInBusiness: user.yearsInBusiness,
          cityOfOperation: user.cityOfOperation,
          bio: user.bio,
          unitsDelivered: user.unitsDelivered,
          isIsoCertified: user.isIsoCertified,
          builderDocs: user.builderDocs,
          builderVerificationStatus: user.builderVerificationStatus,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all verified developers / builders (with optional city filter)
// @route   GET /api/users/developers
// @access  Public
exports.getVerifiedAgents = async (req, res, next) => {
  try {
    const query = {
      $or: [
        { role: 'agent', agentVerificationStatus: 'approved' },
        { agentVerificationStatus: 'approved', isVerified: true },
      ],
    };

    const agents = await User.find(query)
      .select('name profilePicture verificationDocs reraNumber experience cityOfOperation rating reviewCount isVerified agentVerificationStatus')
      .sort({ rating: -1, createdAt: -1 });

    const formattedAgents = agents.map((agent) => ({
      id: agent._id,
      name: agent.name,
      profilePicture: agent.verificationDocs?.profilePhoto || agent.profilePicture || '',
      reraNumber: agent.reraNumber || '',
      experience: agent.experience || '',
      cityOfOperation: agent.cityOfOperation || '',
      rating: agent.rating !== undefined ? agent.rating : 4.5,
      reviewCount: agent.reviewCount !== undefined ? agent.reviewCount : 0,
      isVerified: Boolean(agent.isVerified && agent.agentVerificationStatus === 'approved'),
    }));

    res.status(200).json({
      status: 'success',
      results: formattedAgents.length,
      data: {
        agents: formattedAgents,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.getVerifiedDevelopers = async (req, res, next) => {
  try {
    const { city } = req.query;

    const query = {
      role: 'builder',
      builderVerificationStatus: 'approved',
      isLive: true,
    };

    if (city && city !== 'All India') {
      query.cityOfOperation = { $regex: new RegExp(`^\\s*${city.trim()}\\s*$`, 'i') };
    }

    const developers = await User.find(query).select(
      'name companyName profilePicture builderDocs cityOfOperation yearsInBusiness rating reviewCount isLive priority'
    );

    // Get project counts for all these developers
    const developerIds = developers.map((d) => d._id);
    const Project = require('../../models/project.model');
    const projectCounts = await Project.aggregate([
      { $match: { developer: { $in: developerIds } } },
      { $group: { _id: '$developer', count: { $sum: 1 } } },
    ]);

    const countMap = {};
    projectCounts.forEach((item) => {
      countMap[item._id.toString()] = item.count;
    });

    const formattedDevelopers = developers.map((dev) => {
      const pCount = countMap[dev._id.toString()] || 0;
      const cleanLogo = (url) => (url && !/default-avatar\.png$/i.test(url) ? url : '');
      return {
        id: dev._id,
        name: dev.name,
        companyName: dev.companyName || dev.name,
        profilePicture: dev.profilePicture || 'default-avatar.png',
        logo: cleanLogo(dev.builderDocs?.companyLogo) || cleanLogo(dev.profilePicture),
        cityOfOperation: dev.cityOfOperation || '',
        yearsInBusiness: dev.yearsInBusiness || '',
        rating: dev.rating !== undefined ? dev.rating : 4.5,
        reviewCount: dev.reviewCount !== undefined ? dev.reviewCount : 120,
        priority: Number(dev.priority) || 0,
        projectCount: pCount,
        projectCountDisplay: pCount > 0 ? `${pCount}+ projects` : '0 projects',
      };
    });

    // Sort priority-wise: developers with priority 1, 2, 3... come first, unranked (0) at bottom
    formattedDevelopers.sort((a, b) => {
      const pA = a.priority && a.priority > 0 ? a.priority : 999999;
      const pB = b.priority && b.priority > 0 ? b.priority : 999999;
      if (pA !== pB) return pA - pB;
      return 0;
    });

    res.status(200).json({
      status: 'success',
      results: formattedDevelopers.length,
      data: {
        developers: formattedDevelopers,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get detailed developer / builder profile by ID
// @route   GET /api/users/developers/:id
// @access  Public
exports.getDeveloperProfile = async (req, res, next) => {
  try {
    const mongoose = require('mongoose');
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        status: 'fail',
        message: 'Invalid developer ID format.',
      });
    }

    const developer = await User.findOne({
      _id: req.params.id,
      role: 'builder',
    });

    if (!developer) {
      return res.status(404).json({
        status: 'fail',
        message: 'Developer profile not found or user is not a developer.',
      });
    }

    const Project = require('../../models/project.model');

    // 1. Get total approved projects count
    const projectsCount = await Project.countDocuments({
      developer: developer._id,
      approvalStatus: 'approved',
    });

    // 2. Get operating cities count (distinct cities from their approved projects)
    const cities = await Project.distinct('city', {
      developer: developer._id,
      approvalStatus: 'approved',
    });
    
    // Fallback to 1 if developer has cityOfOperation specified but no projects yet
    const citiesCount = cities.length > 0 ? cities.length : (developer.cityOfOperation ? 1 : 0);

    res.status(200).json({
      status: 'success',
      data: {
        developer: {
          id: developer._id,
          name: developer.name,
          companyName: developer.companyName || developer.name,
          profilePicture: developer.profilePicture || 'default-avatar.png',
          logo: (developer.builderDocs?.companyLogo && !/default-avatar\.png$/i.test(developer.builderDocs.companyLogo)
            ? developer.builderDocs.companyLogo
            : (developer.profilePicture && !/default-avatar\.png$/i.test(developer.profilePicture) ? developer.profilePicture : '')),
          cityOfOperation: developer.cityOfOperation || '',
          yearsInBusiness: developer.yearsInBusiness || '',
          rating: developer.rating !== undefined ? developer.rating : 4.5,
          reviewCount: developer.reviewCount !== undefined ? developer.reviewCount : 120,
          bio: developer.bio || '',
          unitsDelivered: developer.unitsDelivered || '0',
          isIsoCertified: developer.isIsoCertified || false,
          projectsCount,
          citiesCount,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

