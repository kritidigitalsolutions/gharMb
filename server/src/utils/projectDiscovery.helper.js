// Standalone Project records need the same app-facing seller and sale labels
// as developer listings stored as Property records. Keep record IDs/types intact.
module.exports = Object.freeze({
  listingAs: 'Developer / Builder',
  postedByRole: 'Builder',
  listedBy: 'Builder',
  sellerRole: 'Builder',
  ownerRole: 'builder',
  role: 'builder',
  userRole: 'builder',
  isProject: true,
  itemType: 'project',
  listingType: 'project',
  listingFor: 'Sale',
  listingIntent: 'Sale',
  displayListingFor: 'Sale',
  isSale: true,
  isRent: false,
  isResale: false,
});
