const projectDiscoveryFields = require('./projectDiscovery.helper');

const formatIndianPrice = (price) => {
  if (price === undefined || price === null || isNaN(price)) return 'Price on Request';
  const num = Number(price);
  if (num <= 0) return 'Price on Request';
  if (num >= 10000000) {
    const cr = (num / 10000000).toFixed(2).replace(/\.00$/, '');
    return `₹${cr} Cr`;
  }
  if (num >= 100000) {
    const lac = (num / 100000).toFixed(2).replace(/\.00$/, '');
    return `₹${lac} Lac`;
  }
  return `₹${num.toLocaleString('en-IN')}`;
};

const formatProjectForApp = (proj) => {
  const bhkConfigs = (Array.isArray(proj.bhkConfigurations) ? proj.bhkConfigurations : []).map((b) => {
    const label = String(b?.bhkType || b?.bhk || '').trim();
    const minP = Number(b?.minPrice ?? b?.price) || 0;
    const maxP = Number(b?.maxPrice) || minP;
    const plan = b?.planImage || b?.floorPlanUrl || b?.floorPlan || '';
    return {
      ...b,
      bhk: label,
      bhkType: label,
      price: minP,
      minPrice: minP,
      maxPrice: maxP,
      carpetArea: b?.carpetArea !== undefined && b?.carpetArea !== null ? Number(b.carpetArea) : 0,
      planImage: plan,
      floorPlan: plan,
      floorPlanUrl: plan,
    };
  });

  const bhkPrices = bhkConfigs.map((c) => Number(c.minPrice)).filter((n) => !isNaN(n) && n > 0);
  const minProjPrice = bhkPrices.length > 0 ? Math.min(...bhkPrices) : (Number(proj.price) || 0);
  const firstBhk = bhkConfigs.length > 0 ? bhkConfigs[0] : null;
  const bhkNumbers = bhkConfigs
    .map((c) => String(c.bhkType || '').match(/\d+/)?.[0])
    .filter(Boolean);
  const uniqueBhkNums = [...new Set(bhkNumbers)];
  const bhkSummary =
    proj.bhkSummary ||
    (uniqueBhkNums.length > 0
      ? `${uniqueBhkNums.join('/')} BHK`
      : bhkConfigs.map((c) => c.bhkType).filter(Boolean).join(', '));

  const photos = Array.isArray(proj.projectPhotos)
    ? proj.projectPhotos
    : (Array.isArray(proj.photos) ? proj.photos : []);
  const videos = Array.isArray(proj.projectVideos)
    ? proj.projectVideos
    : (Array.isArray(proj.videos) ? proj.videos : []);
  const reraList = Array.isArray(proj.reraNumbers) && proj.reraNumbers.length > 0
    ? proj.reraNumbers
    : (proj.reraProjectNumber ? [{ name: 'Phase 1', reraNumber: proj.reraProjectNumber }] : []);
  const primaryRera = proj.reraProjectNumber || proj.reraNumber || reraList[0]?.reraNumber || '';
  const totalFloorsStr = proj.floors ? String(proj.floors).trim() : (proj.totalFloors ? String(proj.totalFloors).trim() : '');

  return {
    ...proj,
    ...projectDiscoveryFields,
    id: proj._id,
    title: proj.projectName || proj.title || '',
    projectName: proj.projectName || proj.title || '',
    developerName: proj.developerName || proj.developer?.companyName || proj.developer?.name || 'Verified Developer',
    companyName: proj.developer?.companyName || proj.developerName || '',
    owner: proj.developer || proj.owner || null,
    postedBy: proj.developer || proj.postedBy || null,
    category: proj.projectType || proj.category || 'Residential',
    propertyType: proj.projectType || proj.propertyType || 'Residential',
    projectType: proj.projectType || 'Residential',
    projectStatus: proj.projectStatus || 'Under Construction',
    loanApproved: Boolean(proj.loanApproved),
    ocReceived: Boolean(proj.ocReceived),
    ccReceived: Boolean(proj.ccReceived),
    reraRegistered: Boolean(primaryRera || reraList.length > 0),
    reraNumber: primaryRera,
    reraNumbers: reraList,
    address: proj.fullAddress || proj.address || '',
    photos,
    images: photos,
    videos,
    projectVideos: videos,
    thumbnail: photos[0] || '',
    price: minProjPrice,
    formattedPrice: firstBhk?.priceRangeText || (minProjPrice > 0 ? formatIndianPrice(minProjPrice) : 'Price on Request'),
    carpetArea: firstBhk?.carpetArea || 0,
    bhkConfigurations: bhkConfigs,
    bhkSummary,
    hasMultipleBhk: bhkConfigs.length > 0,
    totalUnits: proj.totalUnits || 0,
    floors: totalFloorsStr,
    totalFloors: totalFloorsStr,
    towers: proj.towers || 1,
    openSpace: proj.openSpacePercentage || 0,
    openSpacePercentage: proj.openSpacePercentage || 0,
    possessionDate: proj.possessionDate || '',
    description: proj.description || proj.shortDescription || '',
    allowTokenBooking: proj.allowTokenBooking !== undefined ? Boolean(proj.allowTokenBooking) : true,
    tokenAmount: proj.tokenAmount || 100000,
    isSold: Boolean(proj.isSold),
    saleStatus: proj.saleStatus || 'available',
  };
};

module.exports = { formatProjectForApp, formatIndianPrice };
