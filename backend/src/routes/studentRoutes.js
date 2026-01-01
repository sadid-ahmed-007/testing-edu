const express = require('express');
const multer = require('multer');
const path = require('path');
const { protect, authorize } = require('../middlewares/authMiddleware');
const studentController = require('../controllers/studentController');

const router = express.Router();

// GET /api/v1/students/me/certificates
router.get('/me/certificates', protect, authorize('student'), studentController.getMyCertificates);
router.get('/me/profile', protect, authorize('student'), studentController.getMyProfile);
router.get('/me/enrollments', protect, authorize('student'), studentController.getMyEnrollments);
router.get('/me/profile-requests', protect, authorize('student'), studentController.getMyProfileRequests);
router.patch('/me/contact', protect, authorize('student'), studentController.updateMyContact);
router.post('/me/change-password', protect, authorize('student'), studentController.changePassword);

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});

const allowedProofs = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg'];
const upload = multer({
    storage,
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (!allowedProofs.includes(file.mimetype)) {
            return cb(new Error('Only PDF/PNG/JPG allowed'));
        }
        cb(null, true);
    }
});

const photoUpload = multer({
    storage,
    limits: { fileSize: 500 * 1024 },
    fileFilter: (req, file, cb) => {
        if (!['image/png', 'image/jpeg', 'image/jpg'].includes(file.mimetype)) {
            return cb(new Error('Only JPG/PNG allowed'));
        }
        cb(null, true);
    }
});

router.patch(
    '/me/photo',
    protect,
    authorize('student'),
    photoUpload.single('photo'),
    studentController.updateMyPhoto
);

router.post(
    '/me/profile-request',
    protect,
    authorize('student'),
    upload.fields([
        { name: 'proofDocument', maxCount: 1 },
        { name: 'photo', maxCount: 1 }
    ]),
    studentController.submitProfileRequest
);

module.exports = router;
