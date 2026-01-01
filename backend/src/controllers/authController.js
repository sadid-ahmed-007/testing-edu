const authService = require('../services/authService');
const db = require('../config/db');
const { sendEmailVerificationEmail, sendPasswordResetEmail } = require('../services/emailService');
const { logActivity } = require('../services/activityService');
const bcrypt = require('bcryptjs');

const register = async (req, res) => {
    try {
        const files = req.files || {};
        const studentPhotoPath = files.studentPhoto?.[0]
            ? `/uploads/${files.studentPhoto[0].filename}`
            : null;
        const identityDocPath = files.nidOrBirthCertImage?.[0]
            ? `/uploads/${files.nidOrBirthCertImage[0].filename}`
            : null;
        const authoritySignaturePath = files.authoritySignature?.[0]
            ? `/uploads/${files.authoritySignature[0].filename}`
            : null;

        const payload = {
            ...req.body,
            studentPhotoPath,
            identityDocPath,
            authoritySignaturePath
        };

        const result = await authService.registerUser(payload);

        // fire-and-forget email verification
        if (result.verificationToken) {
            sendEmailVerificationEmail({ to: result.email, token: result.verificationToken })
                .catch((err) => console.error('Email verification send failed:', err));
        }

        res.status(201).json({
            message: 'Registration submitted. Check email to verify, then wait for admin approval.',
            data: { user_id: result.user_id, email: result.email, role: result.role }
        });
        logActivity({ actorUserId: result.user_id, actionType: 'register', entityType: 'user', entityId: result.user_id, details: { role: result.role } }).catch(() => {});
    } catch (error) {
        console.error(error);
        res.status(400).json({ message: error.message });
    }
};

const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: "Email and password are required" });
        }

        const result = await authService.loginUser(email, password);

        res.json({
            message: 'Login successful',
            data: result
        });
        logActivity({ actorUserId: result.user_id, actionType: 'login', entityType: 'user', entityId: result.user_id }).catch(() => {});
    } catch (error) {
        console.error(error);
        res.status(401).json({ message: error.message });
    }
};

const getMe = async (req, res) => {
    const user = req.user;

    if (!user) {
        return res.status(401).json({ message: 'Unauthorized' });
    }

    const connection = await db.getConnection();
    try {
        let institutionName = null;
        let institutionStatus = null;
        let canIssue = user.can_issue;

        if (user.role === 'institution' && user.institution_id) {
            const [rows] = await connection.execute(
                `SELECT institution_name, institution_type, status, can_issue 
                 FROM institutions 
                 WHERE institution_id = ?`,
                [user.institution_id]
            );

            if (rows.length > 0) {
                institutionName = rows[0].institution_name;
                institutionStatus = rows[0].status;
                canIssue = rows[0].can_issue;
                user.institution_type = rows[0].institution_type;
            }
        }

        res.json({
            data: {
                user_id: user.user_id,
                email: user.email,
                role: user.role,
                status: user.status,
                institution_id: user.institution_id || null,
                student_id: user.student_id || null,
                can_issue: canIssue,
                institution_name: institutionName,
                institution_status: institutionStatus,
                institution_type: user.institution_type || null
            }
        });
    } catch (error) {
        console.error('GetMe Error:', error);
        res.status(500).json({ message: 'Server error' });
    } finally {
        connection.release();
    }
};

const verifyEmail = async (req, res) => {
    const { token } = req.body;
    if (!token) {
        return res.status(400).json({ message: 'Token is required' });
    }
    try {
        await authService.verifyEmailToken(token);
        res.json({ message: 'Email verified successfully' });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

const requestPasswordReset = async (req, res) => {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email required' });
    try {
        const { token } = await authService.requestPasswordResetToken(email);
        sendPasswordResetEmail({ to: email, token })
            .catch((err) => console.error('Password reset email failed:', err));
        res.json({ message: 'Password reset requested. Check your email.' });
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

const resetPassword = async (req, res) => {
    const { token, password } = req.body;
    if (!token || !password) {
        return res.status(400).json({ message: 'Token and password are required' });
    }
    try {
        await authService.resetPassword(token, password);
        res.json({ message: 'Password reset successful' });
        logActivity({ actorUserId: null, actionType: 'password_reset', entityType: 'token', entityId: token }).catch(() => {});
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

const changePassword = async (req, res) => {
    const userId = req.user?.user_id;
    const { currentPassword, newPassword } = req.body;
    if (!userId) return res.status(401).json({ message: 'Unauthorized' });
    if (!currentPassword || !newPassword) return res.status(400).json({ message: 'Current and new password are required' });
    if (!authService.validatePassword(newPassword)) {
        return res.status(400).json({ message: 'Password must be at least 8 chars with upper, lower, number, special.' });
    }
    try {
        const connection = await db.getConnection();
        try {
            const [rows] = await connection.execute(
                'SELECT password_hash FROM users WHERE user_id = ?',
                [userId]
            );
            if (rows.length === 0) return res.status(404).json({ message: 'User not found' });
            const isMatch = await bcrypt.compare(currentPassword, rows[0].password_hash);
            if (!isMatch) return res.status(400).json({ message: 'Current password is incorrect' });
            const hashed = await bcrypt.hash(newPassword, 12);
            await connection.execute(
                'UPDATE users SET password_hash = ?, password_changed_at = NOW(), failed_login_attempts = 0, locked_until = NULL WHERE user_id = ?',
                [hashed, userId]
            );
            res.json({ message: 'Password changed successfully' });
            logActivity({ actorUserId: userId, actionType: 'password_change', entityType: 'user', entityId: userId }).catch(() => {});
        } finally {
            connection.release();
        }
    } catch (error) {
        console.error('Change password error:', error);
        res.status(500).json({ message: 'Failed to change password' });
    }
};

module.exports = { register, login, getMe, verifyEmail, requestPasswordReset, resetPassword, changePassword };
