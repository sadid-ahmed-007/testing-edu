const db = require('../config/db');
const {
    sendAccountApprovedEmail,
    sendInstitutionAccessEmail,
    sendProfileRequestDecisionEmail,
    sendRegistrationDecisionEmail
} = require('../services/emailService');
const { logActivity } = require('../services/activityService');
const { decryptValue } = require('../utils/cryptoUtils');

// --- GETTERS ---

// 1. Get Pending Users (Both Students and Institutions)
const getPendingUsers = async (req, res) => {
    const { type } = req.query;
    if (type !== 'student' && type !== 'institution') {
        return res.status(400).json({ message: "Invalid type. Use 'student' or 'institution'." });
    }

    const connection = await db.getConnection();
    try {
        let query = '';
        if (type === 'student') {
            query = `SELECT u.user_id,
                            u.email,
                            s.photo_path,
                            CONCAT(s.first_name, ' ', s.last_name) AS full_name,
                            s.date_of_birth,
                            s.primary_identity_type,
                            s.identity_hash AS identity_hash,
                            s.identity_document_path,
                            s.phone,
                            s.present_address,
                            s.father_name,
                            s.mother_name,
                            u.status
                     FROM users u
                     JOIN students s ON u.user_id = s.user_id
                     WHERE u.role = 'student' AND u.status = 'pending'`;
        } else {
            query = `SELECT u.user_id,
                            u.email,
                            i.institution_name,
                            i.institution_type,
                            i.board,
                            i.eiin,
                            i.registration_number,
                            i.authority_name,
                            i.authority_signature_path,
                            i.phone,
                            i.address,
                            i.status
                     FROM users u
                     JOIN institutions i ON u.user_id = i.user_id
                     WHERE u.role = 'institution' AND u.status = 'pending' AND i.status = 'pending'`;
        }

        const [rows] = await connection.execute(query);

        res.json(rows);
    } catch (error) {
        console.error("Admin Pending Error:", error);
        res.status(500).json({ message: 'Server error' });
    } finally {
        connection.release();
    }
};

// 2. Get Active Institutions
const getActiveInstitutions = async (req, res) => {
    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(
            `SELECT u.user_id,
                    i.institution_name,
                    i.institution_type,
                    i.can_issue
             FROM users u
             JOIN institutions i ON i.user_id = u.user_id
             WHERE u.role = 'institution'
               AND u.status = 'active'
               AND i.status = 'approved'`
        );
        res.json(rows);
    } catch (error) {
        console.error("Admin Load Error:", error);
        res.status(500).json({ message: 'Failed to load institutions' });
    } finally {
        connection.release();
    }
};

// --- ACTIONS ---

// 3. Approve Any User
const approveUser = async (req, res) => {
    const { userId } = req.params;
    const adminUserId = req.user?.user_id || null;
    const connection = await db.getConnection();
    try {
        const [users] = await connection.execute(
            "SELECT user_id, role, status, email, email_verified FROM users WHERE user_id = ?",
            [userId]
        );

        if (users.length === 0) {
            return res.status(404).json({ message: 'User not found' });
        }

        if (!users[0].email_verified) {
            return res.status(400).json({ message: 'User must verify email before approval.' });
        }

        const userWasActive = users[0].status === 'active';
        let institutionWasApproved = false;

        if (users[0].role === 'institution') {
            const [instRows] = await connection.execute(
                'SELECT status FROM institutions WHERE user_id = ?',
                [userId]
            );
            if (instRows.length > 0) {
                institutionWasApproved = instRows[0].status === 'approved';
            }
        }

        await connection.beginTransaction();

        if (!userWasActive) {
            await connection.execute(
                "UPDATE users SET status = 'active' WHERE user_id = ?",
                [userId]
            );
        }

        const role = users[0].role;
        if (role === 'institution') {
            await connection.execute(
                `UPDATE institutions
                 SET status = 'approved',
                     can_issue = 1,
                     approval_reason = NULL
                 WHERE user_id = ?`,
                [userId]
            );
        }

        await connection.commit();

        try {
            const shouldEmail = !userWasActive || (users[0].role === 'institution' && !institutionWasApproved);
            if (!shouldEmail) {
                res.json({ message: 'User already active' });
                return;
            }

            const [profileRows] = await connection.execute(
                `SELECT u.email,
                        u.role,
                        CONCAT(s.first_name, ' ', s.last_name) AS full_name,
                        i.institution_name
                 FROM users u
                 LEFT JOIN students s ON u.user_id = s.user_id
                 LEFT JOIN institutions i ON u.user_id = i.user_id
                 WHERE u.user_id = ?`,
                [userId]
            );

            if (profileRows.length > 0) {
                const profile = profileRows[0];
                const displayName = profile.role === 'institution'
                    ? profile.institution_name
                    : profile.full_name;
                await sendAccountApprovedEmail({
                    to: profile.email,
                    role: profile.role,
                    name: displayName
                });
            }
        } catch (emailError) {
            console.error('Approval email failed:', emailError);
        }

        logActivity({
            actorUserId: adminUserId,
            actionType: 'approve_user',
            entityType: 'user',
            entityId: userId,
            details: { role: users[0].role }
        }).catch(() => {});

        res.json({ message: 'User Approved Successfully' });
    } catch (error) {
        await connection.rollback();
        console.error("Approval Error:", error);
        res.status(500).json({ message: 'Failed to approve user' });
    } finally {
        connection.release();
    }
};

// 4. Toggle Issue Permission (Stop Upload Access)
const toggleIssuePermission = async (req, res) => {
    const { userId } = req.params;
    const { canIssue, reason } = req.body; // true or false
    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(
            `SELECT i.institution_name,
                    i.can_issue,
                    u.email
             FROM institutions i
             JOIN users u ON i.user_id = u.user_id
             WHERE i.user_id = ?`,
            [userId]
        );

        if (rows.length === 0) {
            return res.status(404).json({ message: 'Institution not found' });
        }

        const currentStatus = Boolean(rows[0].can_issue);
        if (currentStatus === Boolean(canIssue)) {
            return res.json({ message: 'Permission already set' });
        }

        await connection.execute(
            "UPDATE institutions SET can_issue = ?, approval_reason = ? WHERE user_id = ?",
            [canIssue, reason || null, userId]
        );

        try {
            await sendInstitutionAccessEmail({
                to: rows[0].email,
                institutionName: rows[0].institution_name,
                canIssue: Boolean(canIssue),
                reason: reason || ''
            });
        } catch (emailError) {
            console.error('Access email failed:', emailError);
        }

        logActivity({
            actorUserId: req.user.user_id,
            actionType: 'toggle_institution_issue',
            entityType: 'institution',
            entityId: userId,
            details: { canIssue: Boolean(canIssue), reason: reason || null }
        }).catch(() => {});

        res.json({ message: `Permission updated to ${canIssue}` });
    } finally {
        connection.release();
    }
};

// Reject Any User with reason
const rejectUser = async (req, res) => {
    const { userId } = req.params;
    const { reason } = req.body;
    const adminUserId = req.user?.user_id || null;
    const connection = await db.getConnection();
    try {
        const [users] = await connection.execute(
            "SELECT user_id, role, status, email FROM users WHERE user_id = ?",
            [userId]
        );
        if (users.length === 0) return res.status(404).json({ message: 'User not found' });
        const user = users[0];
        if (user.status === 'rejected') return res.json({ message: 'User already rejected' });

        await connection.execute(
            "UPDATE users SET status = 'rejected' WHERE user_id = ?",
            [userId]
        );

        if (user.role === 'institution') {
        await connection.execute(
            `UPDATE institutions SET status = 'rejected', approval_reason = ? WHERE user_id = ?`,
            [reason || null, userId]
        );
        }

        try {
            let details = null;
            let email = null;
            let role = user.role;
            let name = '';

            if (role === 'student') {
                const [rows] = await connection.execute(
                    `SELECT u.email,
                            s.first_name,
                            s.middle_name,
                            s.last_name,
                            s.date_of_birth,
                            s.primary_identity_type,
                            s.identity_encrypted,
                            s.identity_iv,
                            s.father_name,
                            s.mother_name,
                            s.phone,
                            s.present_address,
                            s.identity_document_path
                     FROM users u
                     JOIN students s ON u.user_id = s.user_id
                     WHERE u.user_id = ?`,
                    [userId]
                );
                if (rows.length > 0) {
                    const r = rows[0];
                    email = r.email;
                    name = [r.first_name, r.middle_name, r.last_name].filter(Boolean).join(' ').trim();
                    let identityNumber = '';
                    try {
                        identityNumber = decryptValue(r.identity_encrypted, r.identity_iv);
                    } catch (_) {
                        identityNumber = '';
                    }
                    details = {
                        'Full Name': name,
                        'Date of Birth': r.date_of_birth ? r.date_of_birth.toISOString().split('T')[0] : '',
                        'Identity Type': r.primary_identity_type,
                        'Identity Number': identityNumber,
                        'Father Name': r.father_name,
                        'Mother Name': r.mother_name,
                        'Phone': r.phone,
                        'Address': r.present_address,
                        'Identity Document': r.identity_document_path
                    };
                }
            } else if (role === 'institution') {
                const [rows] = await connection.execute(
                    `SELECT u.email,
                            i.institution_name,
                            i.institution_type,
                            i.board,
                            i.eiin,
                            i.registration_number,
                            i.authority_name,
                            i.authority_title,
                            i.phone,
                            i.address,
                            i.authority_signature_path
                     FROM users u
                     JOIN institutions i ON u.user_id = i.user_id
                     WHERE u.user_id = ?`,
                    [userId]
                );
                if (rows.length > 0) {
                    const r = rows[0];
                    email = r.email;
                    name = r.institution_name;
                    details = {
                        'Institution Name': r.institution_name,
                        'Institution Type': r.institution_type,
                        'Board': r.board || '',
                        'EIIN': r.eiin || '',
                        'Registration Number': r.registration_number || '',
                        'Authority Name': r.authority_name,
                        'Authority Title': r.authority_title,
                        'Phone': r.phone,
                        'Address': r.address,
                        'Authority Signature': r.authority_signature_path
                    };
                }
            }

            if (email) {
                await sendRegistrationDecisionEmail({
                    to: email,
                    role,
                    name,
                    approved: false,
                    reason: reason || '',
                    details
                });
            }
        } catch (emailErr) {
            console.error('Rejection email failed:', emailErr);
        }

        logActivity({
            actorUserId: adminUserId,
            actionType: 'reject_user',
            entityType: 'user',
            entityId: userId,
            details: { role: user.role, reason: reason || null }
        }).catch(() => {});

        res.json({ message: 'User rejected' });
    } catch (error) {
        console.error('Rejection Error:', error);
        res.status(500).json({ message: 'Failed to reject user' });
    } finally {
        connection.release();
    }
};

// 5. Get Pending Profile Requests
const getProfileRequests = async (req, res) => {
    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(
            `SELECT 
                pr.request_id,
                pr.created_at,
                pr.requested_first_name,
                pr.requested_middle_name,
                pr.requested_last_name,
                pr.requested_date_of_birth,
                pr.requested_identity_type,
                pr.requested_identity_hash,
                pr.requested_identity_encrypted,
                pr.requested_identity_iv,
                pr.requested_photo_path,
                pr.proof_document_path,
                pr.reason,
                u.email,
                s.student_id,
                s.first_name AS current_first_name,
                s.middle_name AS current_middle_name,
                s.last_name AS current_last_name,
                DATE_FORMAT(s.date_of_birth, '%Y-%m-%d') AS current_date_of_birth,
                s.primary_identity_type AS current_identity_type,
                s.identity_hash AS current_identity_hash,
                s.identity_encrypted AS current_identity_encrypted,
                s.identity_iv AS current_identity_iv,
                s.phone AS current_phone,
                s.present_address AS current_address,
                s.photo_path AS current_photo_path,
                s.father_name AS current_father_name,
                s.mother_name AS current_mother_name
             FROM profile_update_requests pr
             JOIN users u ON pr.user_id = u.user_id
             JOIN students s ON pr.student_id = s.student_id
             WHERE pr.status = 'pending'
             ORDER BY pr.created_at ASC`
        );

        const payload = rows.map((row) => {
            let currentIdentityNumber = '';
            let requestedIdentityNumber = '';
            try {
                if (row.current_identity_encrypted && row.current_identity_iv) {
                    currentIdentityNumber = decryptValue(row.current_identity_encrypted, row.current_identity_iv);
                }
            } catch (_) {
                currentIdentityNumber = '';
            }
            try {
                if (row.requested_identity_encrypted && row.requested_identity_iv) {
                    requestedIdentityNumber = decryptValue(row.requested_identity_encrypted, row.requested_identity_iv);
                }
            } catch (_) {
                requestedIdentityNumber = '';
            }

            const {
                current_identity_encrypted,
                current_identity_iv,
                requested_identity_encrypted,
                requested_identity_iv,
                ...rest
            } = row;

            return {
                ...rest,
                current_identity_number: currentIdentityNumber,
                requested_identity_number: requestedIdentityNumber
            };
        });

        res.json(payload);
    } catch (error) {
        console.error('Profile Request Load Error:', error);
        res.status(500).json({ message: 'Failed to load profile requests' });
    } finally {
        connection.release();
    }
};

// 6. Review Profile Request
const reviewProfileRequest = async (req, res) => {
    const { requestId } = req.params;
    const { action, comment } = req.body;
    const adminUserId = req.user?.user_id || null;

    if (!['approve', 'reject'].includes(action)) {
        return res.status(400).json({ message: 'Invalid action' });
    }

    const connection = await db.getConnection();
    try {
        const [rows] = await connection.execute(
            `SELECT 
                pr.request_id,
                pr.status,
                pr.user_id,
                pr.student_id,
                pr.requested_first_name,
                pr.requested_middle_name,
                pr.requested_last_name,
                DATE_FORMAT(pr.requested_date_of_birth, '%Y-%m-%d') AS requested_date_of_birth,
                pr.requested_identity_type,
                pr.requested_identity_hash,
                pr.requested_identity_encrypted,
                pr.requested_identity_iv,
                pr.requested_photo_path,
                pr.requested_father_name,
                pr.requested_mother_name,
                pr.requested_address,
                pr.proof_document_path,
                pr.reason,
                u.email,
                s.first_name AS current_first_name,
                s.last_name AS current_last_name
             FROM profile_update_requests pr
             JOIN users u ON pr.user_id = u.user_id
             JOIN students s ON pr.student_id = s.student_id
             WHERE pr.request_id = ?`,
            [requestId]
        );

        if (rows.length === 0) {
            return res.status(404).json({ message: 'Request not found' });
        }

        const request = rows[0];
        if (request.status !== 'pending') {
            return res.status(409).json({ message: 'Request already reviewed' });
        }

        await connection.beginTransaction();

        if (action === 'approve') {
            const updates = [];
            const params = [];

            if (request.requested_first_name) {
                updates.push('first_name = ?');
                params.push(request.requested_first_name);
            }
            if (request.requested_middle_name) {
                updates.push('middle_name = ?');
                params.push(request.requested_middle_name);
            }
            if (request.requested_last_name) {
                updates.push('last_name = ?');
                params.push(request.requested_last_name);
            }
            if (request.requested_date_of_birth) {
                updates.push('date_of_birth = ?');
                params.push(request.requested_date_of_birth);
            }
            if (request.requested_identity_type) {
                updates.push('primary_identity_type = ?');
                params.push(request.requested_identity_type);
            }
            if (request.requested_identity_hash) {
                updates.push('identity_hash = ?');
                params.push(request.requested_identity_hash);
            }
            if (request.requested_identity_encrypted) {
                updates.push('identity_encrypted = ?');
                params.push(request.requested_identity_encrypted);
            }
            if (request.requested_identity_iv) {
                updates.push('identity_iv = ?');
                params.push(request.requested_identity_iv);
            }
            if (request.requested_father_name) {
                updates.push('father_name = ?');
                params.push(request.requested_father_name);
            }
            if (request.requested_mother_name) {
                updates.push('mother_name = ?');
                params.push(request.requested_mother_name);
            }
            if (request.requested_address) {
                updates.push('present_address = ?');
                params.push(request.requested_address);
            }

            if (updates.length > 0) {
                updates.push('updated_at = NOW()');
                params.push(request.student_id);
                await connection.execute(
                    `UPDATE students SET ${updates.join(', ')} WHERE student_id = ?`,
                    params
                );
            }

            if (request.requested_photo_path) {
                await connection.execute(
                    'UPDATE students SET photo_path = ?, updated_at = NOW() WHERE user_id = ?',
                    [request.requested_photo_path, request.user_id]
                );
            }
        }

        await connection.execute(
            `UPDATE profile_update_requests
             SET status = ?, reviewed_at = NOW(), reviewed_by = ?, admin_comment = ?
             WHERE request_id = ?`,
            [action === 'approve' ? 'approved' : 'rejected', adminUserId, comment || null, requestId]
        );

        await connection.commit();

        try {
            await sendProfileRequestDecisionEmail({
                to: request.email,
                studentName: [request.current_first_name, request.current_last_name].filter(Boolean).join(' '),
                status: action === 'approve' ? 'approved' : 'rejected',
                comment: comment || ''
            });
        } catch (emailError) {
            console.error('Profile request email failed:', emailError);
        }

        logActivity({
            actorUserId: adminUserId,
            actionType: `profile_request_${action}`,
            entityType: 'profile_update_requests',
            entityId: requestId
        }).catch(() => {});

        res.json({ message: `Request ${action}d successfully` });
    } catch (error) {
        await connection.rollback();
        console.error('Profile Request Review Error:', error);
        res.status(500).json({ message: 'Failed to review request' });
    } finally {
        connection.release();
    }
};

module.exports = {
    getPendingUsers,
    getActiveInstitutions,
    approveUser,
    rejectUser,
    toggleIssuePermission,
    getProfileRequests,
    reviewProfileRequest
};
