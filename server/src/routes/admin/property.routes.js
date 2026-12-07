/**
 * Admin Property Management Routes
 * Exposes listing approvals, deletion, and spotlight adjustments.
 */

const express = require('express');
const propertyController = require('../../controllers/admin/property.controller');
const protect = require('../../middlewares/auth.middleware');
const restrictTo = require('../../middlewares/role.middleware');
const upload = require('../../middlewares/upload.middleware');

const safeUploadAny = (req, res, next) => {
  upload.any()(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        status: 'fail',
        message: err.message || 'Media upload error occurred.',
      });
    }
    next();
  });
};

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Admin Property Management
 *   description: Administrator endpoints for listing, status approvals, delete, and featuring properties
 */

// Route level protections
router.use(protect);
router.use(restrictTo('admin'));

/**
 * @swagger
 * /api/admin/properties:
 *   get:
 *     summary: Retrieve list of all property listings (including pending/suspended)
 *     tags: [Admin Property Management]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Properties list retrieved successfully
 *       401:
 *         description: Unauthorized
 */
router.route('/')
  .get(propertyController.getAllProperties)
  .post(safeUploadAny, propertyController.createProperty);

// Check and trigger 3-day sale confirmation notifications
router.get('/check-sale-confirmations', propertyController.checkSaleConfirmations);

/**
 * @swagger
 * /api/admin/properties/{id}:
 *   delete:
 *     summary: Permanently delete a property listing
 *     tags: [Admin Property Management]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Property deleted successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Property not found
 */
router.route('/:id')
  .put(safeUploadAny, propertyController.updateProperty)
  .patch(safeUploadAny, propertyController.updateProperty)
  .delete(propertyController.deleteProperty);

/**
 * @swagger
 * /api/admin/properties/{id}/status:
 *   patch:
 *     summary: Approve or suspend a property listing
 *     tags: [Admin Property Management]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - status
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [pending, approved, suspended]
 *                 example: approved
 *     responses:
 *       200:
 *         description: Property status updated successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Property not found
 */
router.patch('/:id/status', propertyController.updatePropertyStatus);
router.patch('/:id/commission-discount', propertyController.updateCommissionDiscount);

// Admin Property Sale Management endpoints
router.patch('/:id/mark-sold', propertyController.markPropertyAsSold);
router.patch('/:id/confirm-sale', propertyController.confirmPropertySale);
router.patch('/:id/toggle-sold', propertyController.toggleSoldStatus);
router.patch('/:id/key-handover', propertyController.toggleKeyHandover);

/**
 * @swagger
 * /api/admin/properties/{id}/featured:
 *   patch:
 *     summary: Toggle spotlight/featured status on a property listing
 *     tags: [Admin Property Management]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Property featured status toggled successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Property not found
 */
router.patch('/:id/featured', propertyController.toggleFeatured);

router.route('/:id/investment-score')
  .get(propertyController.getInvestmentScore)
  .put(propertyController.updateInvestmentScore);

module.exports = router;

