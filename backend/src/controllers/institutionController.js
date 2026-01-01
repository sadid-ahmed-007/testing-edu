const db = require('../config/db');
const {
    hashIdentity,
    normalizeIdentityNumber,
    isValidIdentityNumber
} = require('../utils/cryptoUtils');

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

// 1. Enroll a Student
const enrollStudent = async (req, res) => {
    const { localStudentId, identityNumber, department, session, enrollmentDate, classLevel, courseName, programId } = req.body;
    const institutionId = req.user.institution_id;

    if (!institutionId) {
        return res.status(403).json({ message: 'Institution context missing. Please re-login.' });
    }

    const normalizedLocalId = String(localStudentId || '').trim();
    if (!identityNumber || !normalizedLocalId) {
        return res.status(400).json({ message: 'Identity number and local student ID are required.' });
    }

    if (!isValidIdentityNumber(identityNumber)) {
        return res.status(400).json({ message: 'Identity number must be 10/13 digits (NID) or 17 digits (Birth Certificate).' });
    }

    const normalizedIdentity = normalizeIdentityNumber(identityNumber);
    const identityHash = hashIdentity(normalizedIdentity);
    if (!identityHash) {
        return res.status(400).json({ message: 'Invalid identity number.' });
    }

    const connection = await db.getConnection();
    try {
        const [instRows] = await connection.execute(
            'SELECT institution_type FROM institutions WHERE institution_id = ?',
            [institutionId]
        );
        if (instRows.length === 0) {
            return res.status(404).json({ message: 'Institution not found.' });
        }
        const institutionType = instRows[0].institution_type;

        if (!enrollmentDate) {
            return res.status(400).json({ message: 'Enrollment date is required.' });
        }

        if (['UNIVERSITY', 'TECHNICAL'].includes(institutionType) && !department) {
            return res.status(400).json({ message: 'Department is required for this institution type.' });
        }
        if (['HIGH_SCHOOL', 'COLLEGE', 'MADRASAH'].includes(institutionType) && !classLevel) {
            return res.status(400).json({ message: 'Class level is required for this institution type.' });
        }
        if (institutionType === 'TRAINING_CENTRE' && !courseName) {
            return res.status(400).json({ message: 'Course name is required for this institution type.' });
        }
        if (['UNIVERSITY', 'TRAINING_CENTRE'].includes(institutionType) && !programId) {
            return res.status(400).json({ message: 'Program is required for this institution type.' });
        }

        if (programId) {
            const [programRows] = await connection.execute(
                `SELECT program_id FROM institution_programs
                 WHERE program_id = ? AND institution_id = ? AND status = 'approved'`,
                [programId, institutionId]
            );
            if (programRows.length === 0) {
                return res.status(400).json({ message: 'Selected program is not approved for this institution.' });
            }
        }

        const [students] = await connection.execute(
            `SELECT s.student_id 
             FROM students s 
             JOIN users u ON s.user_id = u.user_id
             WHERE s.identity_hash = ?
               AND u.role = 'student'
               AND u.status = 'active'`,
            [identityHash]
        );

        if (students.length === 0) {
            return res.status(404).json({ message: 'Student not found or not yet approved.' });
        }

        const globalStudentId = students[0].student_id;

        const [existing] = await connection.execute(
            `SELECT enrollment_id FROM institution_enrollments WHERE institution_id = ? AND student_id = ?`,
            [institutionId, globalStudentId]
        );

        if (existing.length > 0) {
            return res.status(400).json({ message: 'Student is already enrolled.' });
        }

        const [existingLocalId] = await connection.execute(
            `SELECT enrollment_id FROM institution_enrollments WHERE institution_id = ? AND local_student_id = ?`,
            [institutionId, normalizedLocalId]
        );

        if (existingLocalId.length > 0) {
            return res.status(409).json({ message: 'Local student ID is already in use.' });
        }

        await connection.execute(
            `INSERT INTO institution_enrollments 
                (institution_id, student_id, local_student_id, enrollment_date, department, class_level, course_name, program_id, session_year)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                institutionId,
                globalStudentId,
                normalizedLocalId,
                enrollmentDate,
                department || null,
                classLevel || null,
                courseName || null,
                programId || null,
                session || null
            ]
        );

        // Log
        try {
            const { logActivity } = require('../services/activityService');
            logActivity({
                actorUserId: req.user.user_id,
                actionType: 'student_enrolled',
                entityType: 'enrollment',
                entityId: `${institutionId}-${globalStudentId}`,
                details: { localStudentId, studentId: globalStudentId, programId: programId || null }
            });
        } catch (_) {}

        res.json({ message: 'Student Enrolled Successfully' });
    } catch (error) {
        console.error("Enrollment Error:", error);
        res.status(500).json({ message: 'Server Error' });
    } finally {
        connection.release();
    }
};

// 2. Get My Enrolled Students
const getMyStudents = async (req, res) => {
    const { session, department, classLevel, programId } = req.query;
    const institutionId = req.user.institution_id;

    let query = `
        SELECT ie.local_student_id,
               CONCAT(s.first_name, ' ', s.last_name) AS full_name,
               ie.department,
               ie.session_year,
               s.photo_path,
               ie.class_level,
               ie.course_name
        FROM institution_enrollments ie
        JOIN students s ON ie.student_id = s.student_id
        WHERE ie.institution_id = ?
    `;

    const params = [institutionId];

    if (session) {
        query += ` AND ie.session_year = ?`;
        params.push(session);
    }
    if (department) {
        query += ` AND ie.department = ?`;
        params.push(department);
    }
    if (classLevel) {
        query += ` AND ie.class_level = ?`;
        params.push(classLevel);
    }
    if (programId) {
        query += ` AND ie.program_id = ?`;
        params.push(programId);
    }

    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(query, params);
        res.json(rows);
    } finally {
        connection.release();
    }
};

const getInstitutionStats = async (req, res) => {
    const institutionId = req.user.institution_id;
    if (!institutionId) {
        return res.status(403).json({ message: 'Institution context missing.' });
    }
    const connection = await db.getConnection();
    try {
        const [[studentCount]] = await connection.execute(
            `SELECT COUNT(*) AS total FROM institution_enrollments WHERE institution_id = ?`,
            [institutionId]
        );
        const [[certCount]] = await connection.execute(
            `SELECT COUNT(*) AS total FROM certificates WHERE issuer_id = ?`,
            [institutionId]
        );
        const [[pendingPrograms]] = await connection.execute(
            `SELECT COUNT(*) AS total FROM program_requests WHERE institution_id = ? AND status = 'pending'`,
            [institutionId]
        );
        res.json({
            enrolledStudents: Number(studentCount.total || 0),
            certificatesIssued: Number(certCount.total || 0),
            pendingProgramRequests: Number(pendingPrograms.total || 0)
        });
    } catch (error) {
        console.error('Institution stats error:', error);
        res.status(500).json({ message: 'Failed to load stats' });
    } finally {
        connection.release();
    }
};

const getInstitutionProfile = async (req, res) => {
    const institutionId = req.user.institution_id;
    if (!institutionId) {
        return res.status(403).json({ message: 'Institution context missing.' });
    }

    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(
            `SELECT institution_id, institution_name, institution_type, board, eiin, registration_number,
                    authority_name, authority_title, authority_signature_path, phone, contact_email, address,
                    can_issue, status
             FROM institutions WHERE institution_id = ?`,
            [institutionId]
        );
        if (rows.length === 0) {
            return res.status(404).json({ message: 'Institution not found.' });
        }
        res.json(rows[0]);
    } catch (error) {
        console.error('Institution profile error:', error);
        res.status(500).json({ message: 'Failed to load profile' });
    } finally {
        connection.release();
    }
};

const updateAuthorityInfo = async (req, res) => {
    const institutionId = req.user.institution_id;
    if (!institutionId) {
        return res.status(403).json({ message: 'Institution context missing.' });
    }

    const authorityName = String(req.body.authorityName || '').trim();
    const signaturePath = req.file ? `/uploads/${req.file.filename}` : null;

    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(
            'SELECT institution_type, authority_name, authority_signature_path FROM institutions WHERE institution_id = ?',
            [institutionId]
        );
        if (rows.length === 0) {
            return res.status(404).json({ message: 'Institution not found.' });
        }

        const existing = rows[0];
        const nextName = authorityName || existing.authority_name;
        const nextSignature = signaturePath || existing.authority_signature_path;

        if (!nextName || !nextSignature) {
            return res.status(400).json({ message: 'Authority name and signature are required.' });
        }

        const title = deriveAuthorityTitle(existing.institution_type);

        await connection.execute(
            `UPDATE institutions
             SET authority_name = ?, authority_title = ?, authority_signature_path = ?
             WHERE institution_id = ?`,
            [nextName, title, nextSignature, institutionId]
        );

        try {
            const { logActivity } = require('../services/activityService');
            logActivity({
                actorUserId: req.user.user_id,
                actionType: 'institution_authority_updated',
                entityType: 'institution',
                entityId: institutionId
            });
        } catch (_) {}

        res.json({
            message: 'Authority details updated',
            authority_name: nextName,
            authority_title: title,
            authority_signature_path: nextSignature
        });
    } catch (error) {
        console.error('Authority update error:', error);
        res.status(500).json({ message: 'Failed to update authority details' });
    } finally {
        connection.release();
    }
};

module.exports = { enrollStudent, getMyStudents, getInstitutionStats, getInstitutionProfile, updateAuthorityInfo };
