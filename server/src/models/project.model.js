/**
 * Developer Project Model
 * Comprehensive Schema supporting Developer 5-Step New Launch / Under Construction Project Uploads,
 * Highlights, BHK Configurations, Amenities, Nearby Landmarks, Master Plans, Floor Plans, and Admin Moderation.
 */

const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema(
  {
    // Submission Tracker
    submissionId: {
      type: String,
      unique: true,
      index: true,
    },

    // Developer Reference
    developer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Project must belong to a registered developer.'],
    },

    // Step 1: Basic Info
    projectName: {
      type: String,
      required: [true, 'Project name is required.'],
      trim: true,
    },
    developerName: {
      type: String,
      required: [true, 'Developer / Builder name is required.'],
      trim: true,
    },
    reraProjectNumber: {
      type: String,
      required: [true, 'RERA project registration number is required.'],
      trim: true,
    },
    // Multiple RERA Registrations for Project
    reraNumbers: [
      {
        _id: false,
        name: { type: String, trim: true, default: '' },
        reraNumber: { type: String, trim: true },
      },
    ],
    reraExpiryDate: {
      type: String, // DD/MM/YYYY or ISO Date
      trim: true,
    },
    launchDate: {
      type: String,
      trim: true,
    },
    projectType: {
      type: String,
      enum: ['Residential', 'Commercial', 'Mixed use'],
      default: 'Residential',
    },
    projectStatus: {
      type: String,
      enum: [
        'Under Construction',
        'Ready to Move',
        'New Launch',
        'Under construction',
        'Ready to move',
        'New launch',
      ],
      default: 'Under Construction',
      set: function (val) {
        if (!val) return 'Under Construction';
        const lower = String(val).toLowerCase().trim();
        if (lower === 'ready to move') return 'Ready to Move';
        if (lower === 'new launch') return 'New Launch';
        if (lower === 'under construction') return 'Under Construction';
        return val;
      },
    },
    city: {
      type: String,
      required: [true, 'City is required.'],
      trim: true,
    },
    state: { type: String, trim: true },
    locality: {
      type: String,
      required: [true, 'Locality is required.'],
      trim: true,
    },
    fullAddress: {
      type: String,
      required: [true, 'Full address or pin location is required.'],
      trim: true,
    },
    pincode: {
      type: String,
      required: [true, 'Pincode is required.'],
      trim: true,
    },
    loanApproved: { type: Boolean, default: false },
    ocReceived: { type: Boolean, default: false },
    ccReceived: { type: Boolean, default: false },
    possessionDate: {
      type: String, // e.g. "Dec 2026"
      trim: true,
    },
    projectWebsite: {
      type: String,
      trim: true,
    },
    projectTagline: {
      type: String,
      trim: true,
    },
    shortDescription: {
      type: String,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    // Optional private note from user visible ONLY to Admin
    adminNote: {
      type: String,
      trim: true,
      default: '',
    },

    // Step 2: BHK & Pricing (Project Highlights & Configurations)
    totalUnits: {
      type: Number,
      default: 0,
    },
    openSpacePercentage: {
      type: Number, // e.g. 70
      default: 0,
    },
    floors: {
      type: String, // e.g. "G + 14"
      trim: true,
    },
    towers: {
      type: Number,
      default: 1,
    },

    // BHK Configurations list (Multiple configurations: 1 BHK, 2 BHK, 3 BHK, etc.)
    bhkConfigurations: [
      {
        bhk: { type: String, trim: true }, // App-parity alias for bhkType
        bhkType: { type: String, trim: true }, // e.g. '2 BHK', '3 BHK'
        carpetArea: { type: Number }, // sqft
        price: { type: Number }, // App-parity alias for minPrice
        minPrice: { type: Number },
        maxPrice: { type: Number },
        priceRangeText: { type: String }, // e.g. "₹45 L - ₹65 L"
        availableUnits: { type: Number },
        planImage: { type: String, trim: true },
        floorPlan: { type: String, trim: true },
        floorPlanUrl: { type: String, trim: true },
      },
    ],

    // Step 3: Amenities & Landmarks
    amenities: [
      {
        type: String,
        trim: true,
      },
    ],
    nearbyLandmarks: [
      {
        locationName: { type: String, trim: true }, // e.g. "NH-58"
        distance: { type: String, trim: true }, // e.g. "1.2 km"
      },
    ],
    vastuCompliant: {
      type: Boolean,
      default: false,
    },

    // Step 4: Photos, Short Videos & Plans (Project Gallery)
    projectPhotos: [
      {
        type: String,
      },
    ],
    // Project Gallery - Short Video Support (Walkthroughs, drone overviews, reels, 3D animations)
    projectVideos: [
      {
        type: String,
      },
    ],
    masterPlanUrl: {
      type: String,
      trim: true,
    },
    floorPlanUrl: {
      type: String,
      trim: true,
    },
    brochureUrl: {
      type: String,
      trim: true,
    },

    // Map Coordinates (GeoJSON)
    location: {
      type: {
        type: String,
        default: 'Point',
        enum: ['Point'],
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        default: [72.8561, 19.2812],
      },
    },

    // Moderation & Approval Status
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    rejectionReason: {
      type: String,
      trim: true,
    },
    isLive: {
      type: Boolean,
      default: false,
      index: true,
    },

    // Developer Project Sale / Availability Status
    isSold: {
      type: Boolean,
      default: false,
      index: true,
    },
    saleStatus: {
      type: String,
      enum: ['available', 'sold'],
      default: 'available',
      index: true,
    },
    soldMarkedAt: {
      type: Date,
    },
    soldByAdmin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
    },
    saleNotes: {
      type: String,
      trim: true,
      default: '',
    },

    // Performance Metrics
    viewsCount: {
      type: Number,
      default: 0,
    },
    inquiriesCount: {
      type: Number,
      default: 0,
    },

    // Investment Score & Ratings
    investmentScore: {
      overall: {
        type: Number,
        default: 0,
        min: 0,
        max: 10,
      },
      grade: {
        type: String,
        trim: true,
        default: 'Not Rated',
      },
      totalVotes: {
        type: Number,
        default: 0,
      },
      metrics: {
        connectivity: { type: Number, default: 0, min: 0, max: 10 },
        rentalPotential: { type: Number, default: 0, min: 0, max: 10 },
        growthPotential: { type: Number, default: 0, min: 0, max: 10 },
        familyLiving: { type: Number, default: 0, min: 0, max: 10 },
        futureDemand: { type: Number, default: 0, min: 0, max: 10 },
      },
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual for unified Project Gallery (photos and short videos with type tags)
projectSchema.virtual('gallery').get(function () {
  const isVideo = (url) => {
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
        decoded.includes('contenttype=video')
      );
    } catch (_) {
      return /\.(mp4|webm|mov|m4v|mkv|avi|3gp)/i.test(url) || url.toLowerCase().includes('video');
    }
  };
  const photos = (this.projectPhotos || []).map((url) => ({
    url,
    type: isVideo(url) ? 'video' : 'image',
  }));
  const videos = (this.projectVideos || []).map((url) => ({
    url,
    type: 'video',
  }));
  return [...photos, ...videos];
});

// Virtual for primary RERA number
projectSchema.virtual('reraNumber').get(function () {
  if (Array.isArray(this.reraNumbers) && this.reraNumbers.length > 0) {
    const first = this.reraNumbers[0];
    return typeof first === 'string' ? first : (first?.reraNumber || '');
  }
  return this.reraProjectNumber || '';
});

// Pre-validate hook to synchronize reraNumbers and reraProjectNumber
projectSchema.pre('validate', function () {
  if (Array.isArray(this.reraNumbers) && this.reraNumbers.length > 0) {
    this.reraNumbers = this.reraNumbers
      .map((item, idx) => {
        if (typeof item === 'string') {
          return { name: `Phase ${idx + 1}`, reraNumber: item.trim() };
        }
        return {
          name: (item.name || '').trim(),
          reraNumber: (item.reraNumber || '').trim(),
        };
      })
      .filter((r) => r.reraNumber);

    if (!this.reraProjectNumber && this.reraNumbers.length > 0) {
      this.reraProjectNumber = this.reraNumbers[0].reraNumber;
    }
  } else if (this.reraProjectNumber && (!this.reraNumbers || this.reraNumbers.length === 0)) {
    this.reraNumbers = [{ name: 'Phase 1', reraNumber: this.reraProjectNumber.trim() }];
  }
});

// Auto-generate Project Submission ID before saving
projectSchema.pre('save', function () {
  if (!this.submissionId) {
    const dateStr = new Date().toISOString().slice(2, 10).replace(/-/g, '');
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    this.submissionId = `#GBM-PRJ-${dateStr}-${randomNum}`;
  }
});

// Indexes for searching & filtering
projectSchema.index({ city: 1, projectType: 1, isLive: 1 });
projectSchema.index({ location: '2dsphere' });
projectSchema.index({ projectName: 'text', developerName: 'text', city: 'text', locality: 'text' });

const Project = mongoose.model('Project', projectSchema);

module.exports = Project;
