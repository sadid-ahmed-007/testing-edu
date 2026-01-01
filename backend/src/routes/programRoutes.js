const express = require('express');
const multer = require('multer');
const path = require('path');
const { protect, authorize } = require('../middlewares/authMiddleware');
const programController = require('../controllers/programController');

const router = express.Router();

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}${path.extname(file.originalname)}`);
    }
});
const allowedDocs = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg'];
const upload = multer({
    storage,
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (!allowedDocs.includes(file.mimetype)) {
            return cb(new Error('Only PDF/PNG/JPG allowed'));
        }
        cb(null, true);
    }
});

// Institution
router.post('/request', protect, authorize('institution'), upload.fields([{ name: 'supportingDocument', maxCount: 1 }]), programController.submitProgramRequest);
router.get('/mine', protect, authorize('institution'), programController.listPrograms);
router.get('/requests/mine', protect, authorize('institution'), programController.listMyProgramRequests);

// Admin
router.get('/requests', protect, authorize('admin'), programController.listProgramRequests);
router.post('/requests/:requestId/decision', protect, authorize('admin'), programController.decideProgramRequest);
router.post('/:programId/revoke', protect, authorize('admin'), programController.revokeProgram);

module.exports = router;
