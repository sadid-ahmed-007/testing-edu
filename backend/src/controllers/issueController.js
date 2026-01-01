const db = require('../config/db');
const { v4: uuidv4 } = require('uuid');
const { logActivity } = require('../services/activityService');
const { sendIssueConfirmationEmail } = require('../services/emailService');

// Submit issue/ticket
const submitIssue = async (req, res) => {
    const userId = req.user?.user_id;
    if (!userId) return res.status(401).json({ message: 'Unauthorized' });

    const { issueType, description } = req.body;
    if (!issueType || !description) {
        return res.status(400).json({ message: 'issueType and description are required' });
    }
    if (!['certificate', 'info', 'access', 'technical', 'other'].includes(issueType)) {
        return res.status(400).json({ message: 'Invalid issue type' });
    }

    const files = req.files || {};
    const attachments = (files.attachments || []).map(f => `/uploads/${f.filename}`);
    const ticketNumber = `T-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const issueId = uuidv4();

    const connection = await db.getConnection();
    try {
        await connection.execute(
            `INSERT INTO issue_reports
             (issue_id, reporter_user_id, issue_type, description, attachment_paths, ticket_number, status)
             VALUES (?, ?, ?, ?, ?, ?, 'new')`,
            [issueId, userId, issueType, description, attachments.length ? JSON.stringify(attachments) : null, ticketNumber]
        );
        try {
            const [emailRows] = await connection.execute(
                `SELECT email FROM users WHERE user_id = ?`,
                [userId]
            );
            if (emailRows.length > 0) {
                await sendIssueConfirmationEmail({ to: emailRows[0].email, ticketNumber });
            }
        } catch (emailErr) {
            console.error('Issue confirmation email failed:', emailErr);
        }
        logActivity({
            actorUserId: userId,
            actionType: 'issue_submitted',
            entityType: 'issue',
            entityId: issueId,
            details: { ticketNumber, issueType }
        }).catch(() => {});
        res.status(201).json({ message: 'Issue submitted', ticket_number: ticketNumber });
    } catch (error) {
        console.error('Submit issue error:', error);
        res.status(500).json({ message: 'Failed to submit issue' });
    } finally {
        connection.release();
    }
};

// Admin list issues
const listIssues = async (req, res) => {
    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(
            `SELECT issue_id, reporter_user_id, issue_type, description, attachment_paths, ticket_number, status, created_at
             FROM issue_reports
             ORDER BY created_at DESC`
        );
        res.json(rows);
    } catch (error) {
        console.error('List issues error:', error);
        res.status(500).json({ message: 'Failed to load issues' });
    } finally {
        connection.release();
    }
};

// User: list my issues
const listMyIssues = async (req, res) => {
    const userId = req.user?.user_id;
    if (!userId) return res.status(401).json({ message: 'Unauthorized' });
    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(
            `SELECT issue_id, issue_type, description, ticket_number, status, created_at, updated_at
             FROM issue_reports
             WHERE reporter_user_id = ?
             ORDER BY created_at DESC`,
            [userId]
        );
        res.json(rows);
    } catch (error) {
        console.error('List my issues error:', error);
        res.status(500).json({ message: 'Failed to load issues' });
    } finally {
        connection.release();
    }
};

// Admin update issue status
const updateIssueStatus = async (req, res) => {
    const { issueId } = req.params;
    const { status } = req.body;
    if (!['new', 'in_progress', 'resolved', 'closed'].includes(status)) {
        return res.status(400).json({ message: 'Invalid status' });
    }
    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(
            `SELECT issue_id FROM issue_reports WHERE issue_id = ?`,
            [issueId]
        );
        if (rows.length === 0) return res.status(404).json({ message: 'Issue not found' });

        await connection.execute(
            `UPDATE issue_reports
             SET status = ?, resolved_by = ?, resolved_at = CASE WHEN ? IN ('resolved','closed') THEN NOW() ELSE NULL END
             WHERE issue_id = ?`,
            [status, req.user.user_id, status, issueId]
        );
        logActivity({
            actorUserId: req.user.user_id,
            actionType: 'issue_status_change',
            entityType: 'issue',
            entityId: issueId,
            details: { status }
        }).catch(() => {});
        res.json({ message: 'Issue updated' });
    } catch (error) {
        console.error('Update issue error:', error);
        res.status(500).json({ message: 'Failed to update issue' });
    } finally {
        connection.release();
    }
};

module.exports = {
    submitIssue,
    listIssues,
    listMyIssues,
    updateIssueStatus
};
