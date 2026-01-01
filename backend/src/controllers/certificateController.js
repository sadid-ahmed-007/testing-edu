const db = require('../config/db');
const { v4: uuidv4 } = require('uuid');
const crypto = require('crypto');
const { sendCertificateIssuedEmail } = require('../services/emailService');
const { generateSerial } = require('../services/serialService');
const { logActivity } = require('../services/activityService');

// 1. Issue Certificate (Strict Mode + Serial)
const issueCertificate = async (req, res) => {
    const {
        localStudentId,
        credentialName,
        type,
        issueDate,
        fieldOfStudy,
        gradeGpa,
        metadata,
        details,
        programId
    } = req.body;

    const issuerId = req.user.institution_id;

    const normalizedLocalId = String(localStudentId || '').trim();
    if (!normalizedLocalId || !credentialName || !type || !issueDate) {
        return res.status(400).json({ message: 'Local student ID, credential name, type, and issue date are required.' });
    }

    if (!issuerId) {
        return res.status(403).json({ message: 'Institution context missing. Please re-login.' });
    }

    if (req.user.can_issue === 0 || req.user.can_issue === false) {
        return res.status(403).json({ message: 'Issuing is disabled by the authority.' });
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [instRows] = await connection.execute(
            'SELECT institution_type, institution_name FROM institutions WHERE institution_id = ?',
            [issuerId]
        );
        if (instRows.length === 0) {
            await connection.rollback();
            return res.status(404).json({ message: 'Institution not found.' });
        }
        const institutionType = instRows[0].institution_type;
        const issuerName = instRows[0].institution_name;

        // Verify enrollment
        const [enrolledStudent] = await connection.execute(
            `SELECT s.student_id, CONCAT(s.first_name, ' ', s.last_name) AS full_name, ie.program_id
             FROM institution_enrollments ie
             JOIN students s ON ie.student_id = s.student_id
             WHERE ie.institution_id = ?
               AND ie.local_student_id = ?`,
            [issuerId, normalizedLocalId]
        );

        if (enrolledStudent.length === 0) {
            await connection.rollback();
            return res.status(403).json({ message: 'Access Denied: This student is not enrolled in your institution.' });
        }

        const studentId = enrolledStudent[0].student_id;
        const studentName = enrolledStudent[0].full_name;
        const enrollmentProgramId = enrolledStudent[0].program_id || null;

        let effectiveProgramId = programId || enrollmentProgramId || null;

        if (['UNIVERSITY', 'TRAINING_CENTRE'].includes(institutionType) && !effectiveProgramId) {
            await connection.rollback();
            return res.status(400).json({ message: 'Program is required for this institution type.' });
        }

        if (programId && enrollmentProgramId && programId !== enrollmentProgramId) {
            await connection.rollback();
            return res.status(400).json({ message: 'Selected program does not match enrollment.' });
        }

        if (effectiveProgramId) {
            const [programRows] = await connection.execute(
                `SELECT program_id FROM institution_programs
                 WHERE program_id = ? AND institution_id = ? AND status = 'approved'`,
                [effectiveProgramId, issuerId]
            );
            if (programRows.length === 0) {
                await connection.rollback();
                return res.status(400).json({ message: 'Program is not approved for this institution.' });
            }
        }

        // Generate serial + sequence
        const { sequenceNumber, serial } = await generateSerial(connection);

        // Normalize metadata
        let incomingMetadata = metadata || details || {};
        if (typeof incomingMetadata === 'string') {
            try {
                incomingMetadata = JSON.parse(incomingMetadata);
            } catch (_) {
                incomingMetadata = {};
            }
        }
        const normalizedMetadata = {
            ...incomingMetadata,
            major: fieldOfStudy || incomingMetadata.major || null,
            cgpa: gradeGpa || incomingMetadata.cgpa || null
        };

        if (typeof gradeGpa !== 'undefined') {
            const numericGpa = Number(gradeGpa);
            if (Number.isNaN(numericGpa) || numericGpa < 0) {
                await connection.rollback();
                return res.status(400).json({ message: 'Invalid GPA/CGPA value.' });
            }
            const maxGpa = institutionType === 'UNIVERSITY' ? 4.0 : 5.0;
            if (numericGpa > maxGpa) {
                await connection.rollback();
                return res.status(400).json({ message: `GPA/CGPA cannot exceed ${maxGpa}.` });
            }
        }

        // Hash for immutability
        const uniqueString = `${issuerId}-${studentId}-${credentialName}-${issueDate}-${serial}-${JSON.stringify(normalizedMetadata)}-${Date.now()}`;
        const certificateHash = crypto.createHash('sha256').update(uniqueString).digest('hex');
        const certId = uuidv4();

        await connection.execute(
            `INSERT INTO certificates 
            (certificate_id, sequence_number, serial, student_id, issuer_id, program_id, certificate_type, credential_name, field_of_study, grade_gpa, issue_date, certificate_hash, status, metadata, sharing_enabled) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, 1)`,
            [
                certId,
                sequenceNumber,
                serial.toUpperCase(),
                studentId,
                issuerId,
                effectiveProgramId,
                type,
                credentialName,
                fieldOfStudy || normalizedMetadata.major,
                gradeGpa || normalizedMetadata.cgpa,
                issueDate,
                certificateHash,
                JSON.stringify(normalizedMetadata)
            ]
        );

        await connection.commit();

        logActivity({
            actorUserId: req.user.user_id,
            actionType: 'certificate_issued',
            entityType: 'certificate',
            entityId: certId,
            details: { studentId, issuerId, serial, certificateHash }
        }).catch(() => {});

        try {
            const [studentRows] = await connection.execute(
                `SELECT u.email, CONCAT(s.first_name, ' ', s.last_name) AS full_name
                 FROM students s
                 JOIN users u ON s.user_id = u.user_id
                 WHERE s.student_id = ?`,
                [studentId]
            );

            if (studentRows.length > 0) {
                await sendCertificateIssuedEmail({
                    to: studentRows[0].email,
                    studentName: studentRows[0].full_name,
                    credentialName,
                    issuerName: issuerName || 'Institution',
                    certificateHash,
                    serial
                });
            }
        } catch (emailError) {
            console.error('Certificate email failed:', emailError);
        }

        res.status(201).json({
            message: 'Certificate Issued Successfully',
            certificateHash,
            serial,
            studentName
        });

    } catch (error) {
        await connection.rollback();
        console.error(error);
        res.status(500).json({ message: 'Failed to issue certificate' });
    } finally {
        connection.release();
    }
};

// 2. Toggle Sharing (Student)
const toggleSharing = async (req, res) => {
    const studentId = req.user.student_id;
    const { serial, sharingEnabled } = req.body;
    if (!studentId || !serial || typeof sharingEnabled === 'undefined') {
        return res.status(400).json({ message: 'serial and sharingEnabled required' });
    }
    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(
            `SELECT certificate_id FROM certificates WHERE student_id = ? AND UPPER(serial) = UPPER(?)`,
            [studentId, serial]
        );
        if (rows.length === 0) {
            return res.status(404).json({ message: 'Certificate not found' });
        }
        await connection.execute(
            `UPDATE certificates SET sharing_enabled = ? WHERE certificate_id = ?`,
            [sharingEnabled ? 1 : 0, rows[0].certificate_id]
        );
        res.json({ message: 'Sharing updated' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Failed to update sharing' });
    } finally {
        connection.release();
    }
};

// 3. Get Student's Certificates (For Dashboard)
const getMyCertificates = async (req, res) => {
    const studentId = req.user.student_id; 

    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(
            `SELECT c.serial,
                    c.certificate_hash,
                    c.credential_name,
                    c.certificate_type,
                    c.issue_date,
                    c.status,
                    c.sharing_enabled,
                    i.institution_name 
             FROM certificates c
             JOIN institutions i ON c.issuer_id = i.institution_id
             WHERE c.student_id = ?`,
            [studentId]
        );
        res.json({ certificates: rows });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Error fetching certificates" });
    } finally {
        connection.release();
    }
};

module.exports = { issueCertificate, getMyCertificates, toggleSharing };
