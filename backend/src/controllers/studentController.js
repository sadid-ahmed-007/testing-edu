const db = require('../config/db');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const { validatePassword } = require('../services/authService');
const { sendProfileRequestReceivedEmail } = require('../services/emailService');
const {
    hashIdentity,
    encryptValue,
    decryptValue,
    normalizeIdentityNumber,
    isValidIdentityNumberForType
} = require('../utils/cryptoUtils');

const allowedIdentityTypes = new Set(['nid', 'birth_certificate']);

const getMyCertificates = async (req, res) => {
    const userId = req.user?.user_id; // From JWT token

    if (!userId) {
        return res.status(401).json({ message: 'Unauthorized' });
    }

    const connection = await db.getConnection();
    try {
        const query = `
            SELECT 
                c.serial,
                c.certificate_hash,
                c.credential_name,
                c.certificate_type,
                c.issue_date,
                c.status,
                c.sharing_enabled,
                i.institution_name
            FROM certificates c
            JOIN students s ON c.student_id = s.student_id
            JOIN institutions i ON c.issuer_id = i.institution_id
            WHERE s.user_id = ?
            ORDER BY c.issue_date DESC
        `;

        const [results] = await connection.execute(query, [userId]);

        res.json({
            count: results.length,
            certificates: results
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error fetching certificates' });
    } finally {
        connection.release();
    }
};

const getMyProfile = async (req, res) => {
    const userId = req.user?.user_id;

    if (!userId) {
        return res.status(401).json({ message: 'Unauthorized' });
    }

    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(
            `SELECT 
                u.email,
                s.first_name,
                s.middle_name,
                s.last_name,
                s.date_of_birth,
                s.primary_identity_type,
                s.identity_hash,
                s.identity_encrypted,
                s.identity_iv,
                s.phone,
                s.present_address,
                s.photo_path
             FROM users u
             JOIN students s ON u.user_id = s.user_id
             WHERE u.user_id = ?`,
            [userId]
        );

        if (rows.length === 0) {
            return res.status(404).json({ message: 'Profile not found' });
        }

        const profile = rows[0];
        const [pendingRows] = await connection.execute(
            `SELECT request_id, created_at
             FROM profile_update_requests
             WHERE user_id = ? AND status = 'pending'
             ORDER BY created_at DESC
             LIMIT 1`,
            [userId]
        );

        let identityNumber = null;
        try {
            identityNumber = decryptValue(profile.identity_encrypted, profile.identity_iv);
        } catch (e) {
            identityNumber = null;
        }

        res.json({
            profile: {
                email: profile.email,
                full_name: [profile.first_name, profile.middle_name, profile.last_name].filter(Boolean).join(' ').trim(),
                date_of_birth: profile.date_of_birth
                    ? profile.date_of_birth.toISOString().split('T')[0]
                    : null,
                identity_type: profile.primary_identity_type,
                identity_hash: profile.identity_hash,
                identity_number: identityNumber,
                phone: profile.phone,
                address: profile.present_address,
                photo_url: profile.photo_path
            },
            pendingRequest: pendingRows.length > 0 ? pendingRows[0] : null
        });
    } catch (error) {
        console.error('Profile Load Error:', error);
        res.status(500).json({ message: 'Server error fetching profile' });
    } finally {
        connection.release();
    }
};

const getMyEnrollments = async (req, res) => {
    const userId = req.user?.user_id;
    if (!userId) {
        return res.status(401).json({ message: 'Unauthorized' });
    }
    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(
            `SELECT i.institution_name,
                    i.institution_type,
                    ie.local_student_id,
                    ie.department,
                    ie.session_year
             FROM institution_enrollments ie
             JOIN institutions i ON ie.institution_id = i.institution_id
             JOIN students s ON ie.student_id = s.student_id
             WHERE s.user_id = ?`,
            [userId]
        );
        res.json(rows);
    } catch (error) {
        console.error('Enrollment Load Error:', error);
        res.status(500).json({ message: 'Failed to load enrollments' });
    } finally {
        connection.release();
    }
};

const getMyProfileRequests = async (req, res) => {
    const userId = req.user?.user_id;
    if (!userId) {
        return res.status(401).json({ message: 'Unauthorized' });
    }
    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(
            `SELECT request_id,
                    status,
                    created_at,
                    reviewed_at,
                    admin_comment,
                    requested_first_name,
                    requested_middle_name,
                    requested_last_name,
                    requested_date_of_birth,
                    requested_identity_type,
                    requested_identity_hash,
                    requested_father_name,
                    requested_mother_name,
                    requested_address
             FROM profile_update_requests
             WHERE user_id = ?
             ORDER BY created_at DESC`,
            [userId]
        );
        res.json(rows);
    } catch (error) {
        console.error('Profile Requests Load Error:', error);
        res.status(500).json({ message: 'Failed to load profile requests' });
    } finally {
        connection.release();
    }
};

const updateMyContact = async (req, res) => {
    const userId = req.user?.user_id;
    const phone = typeof req.body.phone === 'string' ? req.body.phone.trim() : null;
    const address = typeof req.body.address === 'string' ? req.body.address.trim() : null;

    if (!userId) {
        return res.status(401).json({ message: 'Unauthorized' });
    }

    if (!phone) {
        return res.status(400).json({ message: 'Phone number is required.' });
    }

    if (address) {
        return res.status(400).json({ message: 'Address changes require admin approval. Use a profile request.' });
    }

    const connection = await db.getConnection();
    try {
        await connection.execute(
            `UPDATE students
             SET phone = ?, updated_at = NOW()
             WHERE user_id = ?`,
            [phone, userId]
        );

        res.json({ message: 'Phone number updated' });
    } catch (error) {
        console.error('Contact Update Error:', error);
        res.status(500).json({ message: 'Failed to update contact details' });
    } finally {
        connection.release();
    }
};

const submitProfileRequest = async (req, res) => {
    const userId = req.user?.user_id;
    if (!userId) {
        return res.status(401).json({ message: 'Unauthorized' });
    }

    const {
        firstName,
        middleName,
        lastName,
        dob,
        identityType,
        identityNumber,
        fatherName,
        motherName,
        address,
        reason
    } = req.body;

    const proofFile = req.files?.proofDocument?.[0];
    const photoFile = req.files?.photo?.[0];

    const connection = await db.getConnection();
    try {
        const [pending] = await connection.execute(
            `SELECT request_id
             FROM profile_update_requests
             WHERE user_id = ? AND status = 'pending'
             LIMIT 1`,
            [userId]
        );

        if (pending.length > 0) {
            return res.status(409).json({ message: 'You already have a pending request.' });
        }

        const [currentRows] = await connection.execute(
            `SELECT 
                s.student_id,
                s.first_name,
                s.middle_name,
                s.last_name,
                s.date_of_birth,
                s.primary_identity_type,
                s.identity_hash,
                s.identity_encrypted,
                s.identity_iv,
                s.father_name,
                s.mother_name,
                s.present_address,
                u.email
             FROM users u
             JOIN students s ON u.user_id = s.user_id
             WHERE u.user_id = ?`,
            [userId]
        );

        if (currentRows.length === 0) {
            return res.status(404).json({ message: 'Profile not found' });
        }

        const current = currentRows[0];
        const currentDob = current.date_of_birth
            ? current.date_of_birth.toISOString().split('T')[0]
            : null;

        const nf = (v) => (typeof v === 'string' ? v.trim() : '');
        const requestedFirst = nf(firstName);
        const requestedMiddle = nf(middleName);
        const requestedLast = nf(lastName);
        const requestedDob = nf(dob);
        const requestedIdentityType = nf(identityType).toLowerCase();
        const requestedIdentityNumber = nf(identityNumber);
        const requestedFather = nf(fatherName);
        const requestedMother = nf(motherName);
        const requestedAddress = nf(address);
        const requestReason = nf(reason);

        if (!requestReason || requestReason.length < 20) {
            return res.status(400).json({ message: 'Reason must be at least 20 characters.' });
        }

        if (requestedIdentityType && !allowedIdentityTypes.has(requestedIdentityType)) {
            return res.status(400).json({ message: 'Invalid identity type' });
        }

        const changes = {};
        if (requestedFirst && requestedFirst !== current.first_name) changes.requested_first_name = requestedFirst;
        if (requestedMiddle && requestedMiddle !== (current.middle_name || '')) changes.requested_middle_name = requestedMiddle;
        if (requestedLast && requestedLast !== current.last_name) changes.requested_last_name = requestedLast;
        if (requestedDob && requestedDob !== currentDob) changes.requested_date_of_birth = requestedDob;
        if (requestedFather && requestedFather !== current.father_name) changes.requested_father_name = requestedFather;
        if (requestedMother && requestedMother !== current.mother_name) changes.requested_mother_name = requestedMother;
        if (requestedAddress && requestedAddress !== (current.present_address || '')) changes.requested_address = requestedAddress;

        let requestedIdentityHash = null;
        let requestedEncrypted = null;
        let requestedIv = null;
        let requestedPrimaryType = null;

        if (requestedIdentityType && requestedIdentityType !== current.primary_identity_type && !requestedIdentityNumber) {
            return res.status(400).json({ message: 'Identity number is required when changing identity type.' });
        }

        if (requestedIdentityNumber) {
            const identityTypeForValidation = requestedIdentityType || current.primary_identity_type;
            if (!isValidIdentityNumberForType(identityTypeForValidation, requestedIdentityNumber)) {
                return res.status(400).json({ message: 'Invalid identity number format.' });
            }
            const normalizedIdentity = normalizeIdentityNumber(requestedIdentityNumber);
            requestedIdentityHash = hashIdentity(normalizedIdentity);
            if (!requestedIdentityHash) {
                return res.status(400).json({ message: 'Invalid identity number' });
            }
            if (requestedIdentityHash !== current.identity_hash) {
                const [existing] = await connection.execute(
                    `SELECT user_id FROM students WHERE identity_hash = ? AND user_id <> ?`,
                    [requestedIdentityHash, userId]
                );
                if (existing.length > 0) {
                    return res.status(409).json({ message: 'This identity number is already registered.' });
                }
                const encrypted = encryptValue(normalizedIdentity);
                requestedEncrypted = encrypted.encrypted;
                requestedIv = encrypted.iv;
                requestedPrimaryType = requestedIdentityType || current.primary_identity_type;
            }
        } else if (requestedIdentityType && requestedIdentityType !== current.primary_identity_type) {
            requestedPrimaryType = requestedIdentityType;
        }

        const requestedPhotoPath = photoFile ? `/uploads/${photoFile.filename}` : null;
        const proofPath = proofFile ? `/uploads/${proofFile.filename}` : null;

        const requiresProof =
            requestedFirst || requestedMiddle || requestedLast || requestedDob ||
            requestedFather || requestedMother || requestedAddress ||
            requestedIdentityHash || requestedPrimaryType;

        if (requiresProof && !proofPath) {
            return res.status(400).json({ message: 'Proof document is required for sensitive changes.' });
        }

        if (Object.keys(changes).length === 0 &&
            !requestedIdentityHash && !requestedPrimaryType && !requestedPhotoPath) {
            return res.status(400).json({ message: 'No changes detected.' });
        }

        const requestId = uuidv4();
        await connection.execute(
            `INSERT INTO profile_update_requests
            (request_id, student_id, user_id, status, requested_first_name, requested_middle_name, requested_last_name,
             requested_date_of_birth, requested_identity_type, requested_identity_hash, requested_identity_encrypted, requested_identity_iv,
             requested_father_name, requested_mother_name, requested_address, requested_photo_path, reason, proof_document_path)
            VALUES (?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                requestId,
                current.student_id,
                userId,
                changes.requested_first_name || null,
                changes.requested_middle_name || null,
                changes.requested_last_name || null,
                changes.requested_date_of_birth || null,
                requestedPrimaryType || null,
                requestedIdentityHash || null,
                requestedEncrypted || null,
                requestedIv || null,
                changes.requested_father_name || null,
                changes.requested_mother_name || null,
                changes.requested_address || null,
                requestedPhotoPath,
                requestReason,
                proofPath
            ]
        );

        try {
            await sendProfileRequestReceivedEmail({
                to: current.email,
                studentName: [current.first_name, current.last_name].join(' ')
            });
        } catch (emailError) {
            console.error('Profile request email failed:', emailError);
        }

        res.status(201).json({ message: 'Profile update request submitted' });
    } catch (error) {
        console.error('Profile Request Error:', error);
        res.status(500).json({ message: 'Failed to submit request' });
    } finally {
        connection.release();
    }
};

const changePassword = async (req, res) => {
    const userId = req.user?.user_id;
    const { currentPassword, newPassword } = req.body;
    if (!userId) return res.status(401).json({ message: 'Unauthorized' });
    if (!currentPassword || !newPassword) return res.status(400).json({ message: 'Current and new password are required' });
    if (!validatePassword(newPassword)) {
        return res.status(400).json({ message: 'Password must be at least 8 chars with upper, lower, number, special.' });
    }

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
    } catch (error) {
        console.error('Change password error:', error);
        res.status(500).json({ message: 'Failed to change password' });
    } finally {
        connection.release();
    }
};

const updateMyPhoto = async (req, res) => {
    const userId = req.user?.user_id;
    if (!userId) {
        return res.status(401).json({ message: 'Unauthorized' });
    }

    const file = req.file || req.files?.photo?.[0];
    if (!file) {
        return res.status(400).json({ message: 'Photo file is required.' });
    }

    const newPhotoPath = `/uploads/${file.filename}`;
    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(
            'SELECT photo_path FROM students WHERE user_id = ?',
            [userId]
        );
        if (rows.length === 0) {
            return res.status(404).json({ message: 'Profile not found' });
        }
        const oldPath = rows[0].photo_path;
        await connection.execute(
            'UPDATE students SET photo_path = ?, updated_at = NOW() WHERE user_id = ?',
            [newPhotoPath, userId]
        );

        if (oldPath && oldPath.startsWith('/uploads/')) {
            const oldFilename = oldPath.replace('/uploads/', '');
            const absolutePath = path.join(__dirname, '../../uploads', oldFilename);
            fs.unlink(absolutePath, () => {});
        }

        res.json({ message: 'Photo updated', photo_url: newPhotoPath });
    } catch (error) {
        console.error('Photo update error:', error);
        res.status(500).json({ message: 'Failed to update photo' });
    } finally {
        connection.release();
    }
};

module.exports = {
    getMyCertificates,
    getMyProfile,
    getMyEnrollments,
    getMyProfileRequests,
    updateMyContact,
    submitProfileRequest,
    changePassword,
    updateMyPhoto
};
