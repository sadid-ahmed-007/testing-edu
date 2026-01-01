const db = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const {
    hashIdentity,
    encryptValue,
    normalizeIdentityNumber,
    isValidIdentityNumberForType
} = require('../utils/cryptoUtils');

const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?]).{8,}$/;

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();

const deriveAuthorityTitle = (type) => {
    switch (type) {
        case 'HIGH_SCHOOL':
        case 'COLLEGE':
        case 'TECHNICAL':
        case 'MADRASAH':
            return 'Principal';
        case 'UNIVERSITY':
            return 'Vice Chancellor';
        case 'TRAINING_CENTRE':
            return 'Director';
        default:
            return 'Authority';
    }
};

const validatePassword = (password) => PASSWORD_REGEX.test(password || '');

// Registration
const registerUser = async (userData) => {
    const { role, email, password, confirmPassword } = userData;
    if (!role || !email || !password) {
        throw new Error('Role, email, and password are required.');
    }
    if (confirmPassword && confirmPassword !== password) {
        throw new Error('Passwords do not match.');
    }
    if (!validatePassword(password)) {
        throw new Error('Password must be at least 8 chars with upper, lower, number, special.');
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const normalizedEmail = normalizeEmail(email);
        const [existingUser] = await connection.execute(
            'SELECT user_id FROM users WHERE email = ?',
            [normalizedEmail]
        );
        if (existingUser.length > 0) {
            throw new Error('User already exists.');
        }

        const hashedPassword = await bcrypt.hash(password, 12);
        const userId = uuidv4();

        await connection.execute(
            `INSERT INTO users (user_id, email, password_hash, role, status, email_verified)
             VALUES (?, ?, ?, ?, 'pending', 0)`,
            [userId, normalizedEmail, hashedPassword, role]
        );

        if (role === 'student') {
            const {
                firstName,
                middleName,
                lastName,
                dateOfBirth,
                primaryIdentityType,
                identityNumber,
                fatherName,
                motherName,
                phone,
                presentAddress,
                studentPhotoPath,
                identityDocPath
            } = userData;

            if (!firstName || !lastName || !dateOfBirth || !primaryIdentityType || !identityNumber || !phone || !presentAddress || !identityDocPath || !studentPhotoPath) {
                throw new Error('Missing required student fields.');
            }
            if (!fatherName || !motherName) {
                throw new Error('Father and mother names are required.');
            }
            const identityType = String(primaryIdentityType || '').toLowerCase();
            if (!['nid', 'birth_certificate'].includes(identityType)) {
                throw new Error('Invalid identity type');
            }

            if (!isValidIdentityNumberForType(identityType, identityNumber)) {
                throw new Error('Invalid identity number format.');
            }

            const normalizedIdentity = normalizeIdentityNumber(identityNumber);
            const identityHash = hashIdentity(normalizedIdentity);
            if (!identityHash) {
                throw new Error('Invalid identity number');
            }
            const [existingIdentity] = await connection.execute(
                'SELECT student_id FROM students WHERE identity_hash = ?',
                [identityHash]
            );
            if (existingIdentity.length > 0) {
                throw new Error('Identity already registered.');
            }

            const encrypted = encryptValue(normalizedIdentity);

            const studentId = uuidv4();
            await connection.execute(
                `INSERT INTO students
                (student_id, user_id, first_name, middle_name, last_name, date_of_birth, father_name, mother_name,
                 primary_identity_type, identity_hash, identity_encrypted, identity_iv, identity_document_path,
                 phone, present_address, photo_path, sharing_enabled)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
                [
                    studentId,
                    userId,
                    firstName,
                    middleName || null,
                    lastName,
                    dateOfBirth,
                    fatherName || '',
                    motherName || '',
                    identityType,
                    identityHash,
                    encrypted.encrypted,
                    encrypted.iv,
                    identityDocPath,
                    phone,
                    presentAddress,
                    studentPhotoPath,
                    1
                ]
            );
        } else if (role === 'institution') {
            const {
                institutionName,
                institutionType,
                board,
                eiin,
                registrationNumber,
                authorityName,
                authoritySignaturePath,
                phone,
                address
            } = userData;

            const type = String(institutionType || '').toUpperCase();
            const boardValue = board ? String(board).toUpperCase() : null;
            if (!institutionName || !type || !phone || !address) {
                throw new Error('Missing required institution fields.');
            }

            // Board/type rules
            if (type === 'MADRASAH' && boardValue !== 'MADRASAH') throw new Error('Madrasah type requires MADRASAH board.');
            if (type === 'TECHNICAL' && boardValue !== 'TECHNICAL') throw new Error('Technical type requires TECHNICAL board.');
            if ((type === 'UNIVERSITY' || type === 'TRAINING_CENTRE') && boardValue) throw new Error('University/Training Centre should not set a board.');
            if (['HIGH_SCHOOL', 'COLLEGE'].includes(type) && ['MADRASAH', 'TECHNICAL'].includes(boardValue)) {
                throw new Error('Invalid board for institution type.');
            }
            if (['HIGH_SCHOOL', 'COLLEGE', 'MADRASAH', 'TECHNICAL'].includes(type) && !eiin) {
                throw new Error('EIIN is required for this institution type.');
            }
            if (['UNIVERSITY', 'TRAINING_CENTRE'].includes(type) && !registrationNumber) {
                throw new Error('Registration number required.');
            }
            if (eiin && !/^\d{6}$/.test(String(eiin))) {
                throw new Error('EIIN must be 6 digits.');
            }

            const title = deriveAuthorityTitle(type);
            const institutionId = uuidv4();
            await connection.execute(
                `INSERT INTO institutions
                 (institution_id, user_id, institution_name, institution_type, board, eiin, registration_number,
                  authority_name, authority_title, authority_signature_path, phone, contact_email, address,
                  can_issue, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'pending')`,
                [
                    institutionId,
                    userId,
                    institutionName,
                    type,
                    boardValue || null,
                    eiin || null,
                    registrationNumber || null,
                    authorityName || null,
                    title,
                    authoritySignaturePath || null,
                    phone,
                    normalizedEmail,
                    address
                ]
            );
        } else {
            throw new Error('Invalid role for registration.');
        }

        await connection.commit();

        const verificationToken = uuidv4();
        await connection.execute(
            `INSERT INTO email_verification_tokens (token_id, user_id, token, expires_at)
             VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 24 HOUR))`,
            [uuidv4(), userId, verificationToken]
        );

        return { user_id: userId, email: normalizedEmail, role, verificationToken };
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
};

// Login
const loginUser = async (email, password) => {
    const connection = await db.getConnection();
    try {
        const normalizedEmail = normalizeEmail(email);
        const [users] = await connection.execute(
            'SELECT * FROM users WHERE email = ?',
            [normalizedEmail]
        );

        if (users.length === 0) {
            throw new Error('Invalid credentials');
        }

        const user = users[0];
        const now = new Date();

        if (user.locked_until && new Date(user.locked_until) > now) {
            throw new Error('Account locked. Try again later.');
        }

        if (user.locked_until && new Date(user.locked_until) <= now && user.failed_login_attempts) {
            await connection.execute(
                'UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE user_id = ?',
                [user.user_id]
            );
            user.failed_login_attempts = 0;
            user.locked_until = null;
        }

        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) {
            const failedAttempts = Number(user.failed_login_attempts || 0) + 1;
            let lockedUntil = null;
            if (failedAttempts >= 5) {
                lockedUntil = new Date(Date.now() + 15 * 60 * 1000);
            }
            await connection.execute(
                'UPDATE users SET failed_login_attempts = ?, locked_until = ? WHERE user_id = ?',
                [lockedUntil ? 0 : failedAttempts, lockedUntil, user.user_id]
            );
            if (lockedUntil) {
                throw new Error('Account locked. Try again in 15 minutes.');
            }
            throw new Error('Invalid credentials');
        }

        if (user.status !== 'active') {
            throw new Error(`Account is ${user.status}. Please wait for admin approval.`);
        }
        if (!user.email_verified) {
            throw new Error('Email not verified yet.');
        }

        await connection.execute(
            'UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login = NOW() WHERE user_id = ?',
            [user.user_id]
        );

        let institutionId = null;
        let institutionName = null;
        let institutionType = null;
        let canIssue = null;
        let studentId = null;

        if (user.role === 'institution') {
            const [inst] = await connection.execute(
                'SELECT institution_id, institution_name, institution_type, status, can_issue FROM institutions WHERE user_id = ?',
                [user.user_id]
            );
            if (inst.length === 0) throw new Error('Institution profile not found.');
            if (inst[0].status !== 'approved') throw new Error('Institution account is pending approval.');
            institutionId = inst[0].institution_id;
            institutionName = inst[0].institution_name;
            institutionType = inst[0].institution_type;
            canIssue = inst[0].can_issue;
        } else if (user.role === 'student') {
            const [stud] = await connection.execute('SELECT student_id FROM students WHERE user_id = ?', [user.user_id]);
            if (stud.length > 0) studentId = stud[0].student_id;
        }

        const token = jwt.sign(
            { 
                id: user.user_id, 
                role: user.role,
                institution_id: institutionId || undefined,
                student_id: studentId || undefined
            },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        return {
            user_id: user.user_id,
            email: user.email,
            role: user.role,
            institution_name: institutionName,
            institution_type: institutionType,
            can_issue: canIssue,
            token
        };
    } finally {
        connection.release();
    }
};

const verifyEmailToken = async (token) => {
    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(
            `SELECT token_id, user_id, expires_at, used_at
             FROM email_verification_tokens
             WHERE token = ?`,
            [token]
        );
        if (rows.length === 0) throw new Error('Invalid token');
        const t = rows[0];
        if (t.used_at) throw new Error('Token already used');
        if (new Date(t.expires_at) < new Date()) throw new Error('Token expired');

        await connection.beginTransaction();
        await connection.execute(
            'UPDATE users SET email_verified = 1 WHERE user_id = ?',
            [t.user_id]
        );
        await connection.execute(
            'UPDATE email_verification_tokens SET used_at = NOW() WHERE token_id = ?',
            [t.token_id]
        );
        await connection.commit();
        return true;
    } catch (err) {
        await connection.rollback();
        throw err;
    } finally {
        connection.release();
    }
};

const requestPasswordResetToken = async (email) => {
    const connection = await db.getConnection();
    try {
        const normalizedEmail = normalizeEmail(email);
        const [users] = await connection.execute(
            'SELECT user_id FROM users WHERE email = ?',
            [normalizedEmail]
        );
        if (users.length === 0) throw new Error('User not found');
        const userId = users[0].user_id;
        const token = uuidv4();
        await connection.execute(
            `INSERT INTO password_reset_tokens (token_id, user_id, token, expires_at)
             VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 1 HOUR))`,
            [uuidv4(), userId, token]
        );
        return { token };
    } finally {
        connection.release();
    }
};

const resetPassword = async (token, newPassword) => {
    if (!validatePassword(newPassword)) {
        throw new Error('Password must be at least 8 chars with upper, lower, number, special.');
    }
    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(
            `SELECT token_id, user_id, expires_at, used_at
             FROM password_reset_tokens
             WHERE token = ?`,
            [token]
        );
        if (rows.length === 0) throw new Error('Invalid token');
        const t = rows[0];
        if (t.used_at) throw new Error('Token already used');
        if (new Date(t.expires_at) < new Date()) throw new Error('Token expired');

        await connection.beginTransaction();
        const hashed = await bcrypt.hash(newPassword, 12);
        await connection.execute(
            'UPDATE users SET password_hash = ?, password_changed_at = NOW(), failed_login_attempts = 0, locked_until = NULL WHERE user_id = ?',
            [hashed, t.user_id]
        );
        await connection.execute(
            'UPDATE password_reset_tokens SET used_at = NOW() WHERE token_id = ?',
            [t.token_id]
        );
        await connection.commit();
        return true;
    } catch (err) {
        await connection.rollback();
        throw err;
    } finally {
        connection.release();
    }
};

module.exports = {
    registerUser,
    loginUser,
    verifyEmailToken,
    requestPasswordResetToken,
    resetPassword,
    validatePassword
};
