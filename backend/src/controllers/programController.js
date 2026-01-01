const db = require('../config/db');
const { v4: uuidv4 } = require('uuid');
const { logActivity } = require('../services/activityService');
const { sendProgramDecisionEmail } = require('../services/emailService');

// Submit program approval request (institution)
const submitProgramRequest = async (req, res) => {
    const institutionId = req.user.institution_id;
    const { programName, programType, description } = req.body;
    const doc = req.files?.supportingDocument?.[0];
    if (!institutionId) return res.status(403).json({ message: 'Institution context missing' });
    if (!programName || !programType) return res.status(400).json({ message: 'programName and programType are required' });

    const normalizedType = String(programType).toLowerCase();
    if (!['degree', 'training', 'skill'].includes(normalizedType)) {
        return res.status(400).json({ message: 'Invalid program type' });
    }

    const supportingPath = doc ? `/uploads/${doc.filename}` : null;
    const requestId = uuidv4();
    const connection = await db.getConnection();
    try {
        const [instRows] = await connection.execute(
            'SELECT institution_type FROM institutions WHERE institution_id = ?',
            [institutionId]
        );
        if (instRows.length === 0) return res.status(404).json({ message: 'Institution not found' });
        const institutionType = instRows[0].institution_type;
        if (!['UNIVERSITY', 'TRAINING_CENTRE'].includes(institutionType)) {
            return res.status(403).json({ message: 'Program approval is only available for universities and training centres.' });
        }

        await connection.execute(
            `INSERT INTO program_requests 
             (request_id, institution_id, program_name, program_type, description, supporting_document_path, status)
             VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
            [requestId, institutionId, programName, normalizedType, description || null, supportingPath]
        );
        logActivity({
            actorUserId: req.user.user_id,
            actionType: 'program_request_submitted',
            entityType: 'program_request',
            entityId: requestId,
            details: { programName, programType: normalizedType }
        }).catch(() => {});
        res.status(201).json({ message: 'Program request submitted', request_id: requestId });
    } catch (error) {
        console.error('Program request error:', error);
        res.status(500).json({ message: 'Failed to submit request' });
    } finally {
        connection.release();
    }
};

// Admin: list pending program requests
const listProgramRequests = async (req, res) => {
    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(
            `SELECT pr.request_id, pr.institution_id, pr.program_name, pr.program_type, pr.description,
                    pr.supporting_document_path, pr.status, pr.created_at,
                    i.institution_name, i.institution_type
             FROM program_requests pr
             JOIN institutions i ON pr.institution_id = i.institution_id
             WHERE pr.status = 'pending'
             ORDER BY pr.created_at ASC`
        );
        res.json(rows);
    } catch (error) {
        console.error('List program requests error:', error);
        res.status(500).json({ message: 'Failed to load program requests' });
    } finally {
        connection.release();
    }
};

// Admin: decide program request
const decideProgramRequest = async (req, res) => {
    const { requestId } = req.params;
    const { action, comment } = req.body;
    if (!['approve', 'reject'].includes(action)) {
        return res.status(400).json({ message: 'Invalid action' });
    }
    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(
            `SELECT request_id, institution_id, program_name, program_type, description, supporting_document_path, status
             FROM program_requests
             WHERE request_id = ?`,
            [requestId]
        );
        if (rows.length === 0) return res.status(404).json({ message: 'Request not found' });
        const reqRow = rows[0];
        if (reqRow.status !== 'pending') return res.status(409).json({ message: 'Request already reviewed' });

        await connection.beginTransaction();

        if (action === 'approve') {
            const programId = uuidv4();
            await connection.execute(
                `INSERT INTO institution_programs
                 (program_id, institution_id, program_name, program_type, description, status, approved_at)
                 VALUES (?, ?, ?, ?, ?, 'approved', NOW())`,
                [programId, reqRow.institution_id, reqRow.program_name, reqRow.program_type, reqRow.description || null]
            );
        }

        await connection.execute(
            `UPDATE program_requests
             SET status = ?, reviewed_by = ?, reviewed_at = NOW(), reviewer_comment = ?
             WHERE request_id = ?`,
            [action === 'approve' ? 'approved' : 'rejected', req.user.user_id, comment || null, requestId]
        );

        await connection.commit();
        try {
            const [emailRows] = await connection.execute(
                `SELECT u.email
                 FROM institutions i
                 JOIN users u ON i.user_id = u.user_id
                 WHERE i.institution_id = ?`,
                [reqRow.institution_id]
            );
            if (emailRows.length > 0) {
                await sendProgramDecisionEmail({
                    to: emailRows[0].email,
                    programName: reqRow.program_name,
                    action,
                    comment
                });
            }
        } catch (emailErr) {
            console.error('Program decision email failed:', emailErr);
        }

        logActivity({
            actorUserId: req.user.user_id,
            actionType: `program_request_${action}`,
            entityType: 'program_request',
            entityId: requestId
        }).catch(() => {});
        res.json({ message: `Program ${action}d` });
    } catch (error) {
        await connection.rollback();
        console.error('Decide program request error:', error);
        res.status(500).json({ message: 'Failed to update request' });
    } finally {
        connection.release();
    }
};

// Institution: list own programs
const listPrograms = async (req, res) => {
    const institutionId = req.user.institution_id;
    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(
            `SELECT program_id, program_name, program_type, description, status
             FROM institution_programs
             WHERE institution_id = ?`,
            [institutionId]
        );
        res.json(rows);
    } catch (error) {
        console.error('List programs error:', error);
        res.status(500).json({ message: 'Failed to load programs' });
    } finally {
        connection.release();
    }
};

const listMyProgramRequests = async (req, res) => {
    const institutionId = req.user.institution_id;
    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(
            `SELECT request_id, program_name, program_type, description, status, created_at, reviewer_comment
             FROM program_requests
             WHERE institution_id = ?
             ORDER BY created_at DESC`,
            [institutionId]
        );
        res.json(rows);
    } catch (error) {
        console.error('List program requests error:', error);
        res.status(500).json({ message: 'Failed to load program requests' });
    } finally {
        connection.release();
    }
};

// Admin: revoke approved program
const revokeProgram = async (req, res) => {
    const { programId } = req.params;
    const { reason } = req.body;
    if (!programId) return res.status(400).json({ message: 'Program ID required' });
    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(
            `SELECT program_id, status FROM institution_programs WHERE program_id = ?`,
            [programId]
        );
        if (rows.length === 0) return res.status(404).json({ message: 'Program not found' });
        if (rows[0].status === 'revoked') {
            return res.status(409).json({ message: 'Program already revoked' });
        }

        await connection.execute(
            `UPDATE institution_programs
             SET status = 'revoked', revoked_reason = ?, revoked_by = ?, revoked_at = NOW()
             WHERE program_id = ?`,
            [reason || null, req.user.user_id, programId]
        );

        logActivity({
            actorUserId: req.user.user_id,
            actionType: 'program_revoked',
            entityType: 'institution_program',
            entityId: programId,
            details: { reason: reason || null }
        }).catch(() => {});

        res.json({ message: 'Program revoked' });
    } catch (error) {
        console.error('Revoke program error:', error);
        res.status(500).json({ message: 'Failed to revoke program' });
    } finally {
        connection.release();
    }
};

module.exports = {
    submitProgramRequest,
    listProgramRequests,
    decideProgramRequest,
    listPrograms,
    listMyProgramRequests,
    revokeProgram
};
