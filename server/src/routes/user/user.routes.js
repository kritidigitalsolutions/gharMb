/**
 * App Client User Routes
 * Exposes endpoints for profile data, Agent Registration, and Developer Registration.
 */

const express = require('express');
const userController = require('../../controllers/user/user.controller');
const propertyController = require('../../controllers/user/property.controller');
const developerReviewController = require('../../controllers/user/developer-review.controller');
const userAuth = require('../../middlewares/userAuth.middleware');
const restrictTo = require('../../middlewares/role.middleware');
const upload = require('../../middlewares/upload.middleware');

const router = express.Router();

const propertyReviewController = require('../../controllers/user/property-review.controller');

router.get('/developers', userController.getVerifiedDevelopers);

router.get('/developers/:id', userController.getDeveloperProfile);

router.get('/developers/:id/reviews', developerReviewController.getDeveloperReviews);

router.get('/agents', userController.getVerifiedAgents);

// Public owner rating summary & property reviews
router.get('/:id/ratings', propertyReviewController.getOwnerReviewsById);

// All routes require login
router.use(userAuth);

router.post('/developers/:id/reviews', developerReviewController.createDeveloperReview);
router.post('/developers/:id/review', developerReviewController.createDeveloperReview);

router.get('/me', userController.getMe);
router.get('/me/ratings', propertyReviewController.getMyOwnerReviews);
router.get('/verification-status', userController.getVerificationStatus);
router.get('/status', userController.getVerificationStatus);
router.get('/dashboard', propertyController.getMyDashboard);
router.get('/my-dashboard', propertyController.getMyDashboard);

router.patch('/update-me', upload.any(), userController.updateMe);

router.post('/register-agent', upload.any(), userController.registerAgent);

router.post('/register-developer', upload.any(), userController.registerDeveloper);

module.exports = router;

