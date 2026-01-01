const express = require('express');
const multer = require('multer');
const path = require('path');
const { protect, authorize } = require('../middlewares/authMiddleware');
const institutionController = require('../controllers/institutionController');

const router = express.Router();

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}${path.extname(file.originalname)}`);
    }
});

const allowedImage = ['image/jpeg', 'image/png', 'image/jpg'];
const upload = multer({
    storage,
    limits: { fileSize: 1 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (!allowedImage.includes(file.mimetype)) {
            return cb(new Error('Invalid file type for authoritySignature. Only JPG/PNG allowed.'));
        }
        cb(null, true);
    }
});

router.post('/enroll', protect, authorize('institution'), institutionController.enrollStudent);
router.get('/students', protect, authorize('institution'), institutionController.getMyStudents);
router.get('/stats', protect, authorize('institution'), institutionController.getInstitutionStats);
router.get('/profile', protect, authorize('institution'), institutionController.getInstitutionProfile);
router.patch('/authority', protect, authorize('institution'), upload.single('authoritySignature'), institutionController.updateAuthorityInfo);

module.exports = router;
