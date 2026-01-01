const path = require('path');
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const multer = require('multer');
const { apiLimiter, verifyLimiter } = require('./middlewares/rateLimiter');

// Load environment variables
dotenv.config();

// Import Routes
const authRoutes = require('./routes/authRoutes');
const certificateRoutes = require('./routes/certificateRoutes');
const verifyRoutes = require('./routes/verifyRoutes');
const studentRoutes = require('./routes/studentRoutes');
const adminRoutes = require('./routes/adminRoutes'); // Explicit import
const institutionRoutes = require('./routes/institutionRoutes');
const programRoutes = require('./routes/programRoutes');
const issueRoutes = require('./routes/issueRoutes');

const app = express();

// --- MIDDLEWARE ---
app.use(cors());
app.use(express.json()); // <--- Essential for parsing Login JSON body
app.use(express.urlencoded({ extended: true })); // Helps with form data
app.use(apiLimiter); // global API limiter

// Public Uploads Folder
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// --- ROUTES ---
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/certificates', certificateRoutes);
app.use('/api/v1/verify', verifyLimiter, verifyRoutes);
app.use('/api/v1/students', studentRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/institution', institutionRoutes);
app.use('/api/v1/programs', programRoutes);
app.use('/api/v1/issues', issueRoutes);

// Health Check
app.get('/', (req, res) => {
    res.json({ status: 'active', system: 'EduAuth Registry API' });
});

// Error handler (multer + generic)
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        return res.status(400).json({ message: err.message });
    }
    if (err && err.message && err.message.startsWith('Invalid file type')) {
        return res.status(400).json({ message: err.message });
    }
    if (err) {
        console.error('Unhandled error:', err);
        return res.status(500).json({ message: 'Server error' });
    }
    return next();
});

module.exports = app;
