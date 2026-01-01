const express = require('express');
const multer = require('multer');
const path = require('path');
const { protect, authorize } = require('../middlewares/authMiddleware');
const issueController = require('../controllers/issueController');

const router = express.Router();

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}${path.extname(file.originalname)}`);
    }
});

const allowedAttachments = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg'];
const upload = multer({
    storage,
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (!allowedAttachments.includes(file.mimetype)) {
            return cb(new Error('Only PDF/PNG/JPG allowed'));
        }
        cb(null, true);
    }
});

// Student/Institution: submit issue
router.post('/', protect, upload.fields([{ name: 'attachments', maxCount: 3 }]), issueController.submitIssue);

router.get('/mine', protect, issueController.listMyIssues);

// Admin: list/update
router.get('/', protect, authorize('admin'), issueController.listIssues);
router.patch('/:issueId/status', protect, authorize('admin'), issueController.updateIssueStatus);

module.exports = router;
