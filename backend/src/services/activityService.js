const db = require('../config/db');
const { v4: uuidv4 } = require('uuid');

const logActivity = async ({ actorUserId = null, actionType, entityType = null, entityId = null, details = null }) => {
    if (!actionType) return;
    const connection = await db.getConnection();
    try {
        await connection.execute(
            `INSERT INTO activity_logs (log_id, actor_user_id, action_type, entity_type, entity_id, details)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
                uuidv4(),
                actorUserId,
                actionType,
                entityType,
                entityId,
                details ? JSON.stringify(details) : null
            ]
        );
    } catch (err) {
        console.error('Activity log failed:', err.message);
    } finally {
        connection.release();
    }
};

module.exports = { logActivity };
