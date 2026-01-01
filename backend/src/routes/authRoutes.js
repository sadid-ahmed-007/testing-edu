const express = require('express');
const multer = require('multer');
const path = require('path');
const authController = require('../controllers/authController');
const { protect } = require('../middlewares/authMiddleware');
const { loginLimiter, registerLimiter } = require('../middlewares/rateLimiter');

const router = express.Router();

// Configure file storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}${path.extname(file.originalname)}`);
    }
});

const allowedImage = ['image/jpeg', 'image/png', 'image/jpg'];
const allowedIdentity = [...allowedImage, 'application/pdf'];
const upload = multer({
    storage,
    limits: { fileSize: 2 * 1024 * 1024 }, // 2MB max per file
    fileFilter: (req, file, cb) => {
        const isIdentityDoc = file.fieldname === 'nidOrBirthCertImage';
        const allowed = isIdentityDoc ? allowedIdentity : allowedImage;
        if (!allowed.includes(file.mimetype)) {
            const label = isIdentityDoc ? 'JPG/PNG/PDF' : 'JPG/PNG';
            return cb(new Error(`Invalid file type for ${file.fieldname}. Only ${label} allowed.`));
        }
        cb(null, true);
    }
});

// Post-upload size checks for stricter per-field caps
const enforceFieldSizes = (req, res, next) => {
    const files = req.files || {};
    const overLimit = [];
    const check = (f, maxBytes, label) => {
        if (f && f[0] && f[0].size > maxBytes) {
            overLimit.push(`${label} exceeds limit`);
        }
    };
    check(files.studentPhoto, 500 * 1024, 'studentPhoto >500KB');
    check(files.nidOrBirthCertImage, 2 * 1024 * 1024, 'nidOrBirthCertImage >2MB');
    if (overLimit.length > 0) {
        return res.status(400).json({ message: overLimit.join('; ') });
    }
    next();
};

// Register (student/institution) with photos/documents
router.post(
    '/register',
    registerLimiter,
    upload.fields([
        { name: 'studentPhoto', maxCount: 1 },
        { name: 'nidOrBirthCertImage', maxCount: 1 }
    ]),
    enforceFieldSizes,
    authController.register
);

router.post('/login', loginLimiter, authController.login);
router.get('/me', protect, authController.getMe);
router.post('/verify-email', authController.verifyEmail);
router.post('/request-password-reset', authController.requestPasswordReset);
router.post('/reset-password', authController.resetPassword);
router.post('/change-password', protect, authController.changePassword);

module.exports = router;
