const db = require('../config/db');
const { computeCheckDigit } = require('../services/serialService');

const verifyCertificate = async (req, res) => {
    const { hash } = req.params; // could be serial or hash
    const raw = String(hash || '').trim();
    const normalized = raw.toUpperCase().replace(/\s/g, '');
    const isSerial = /^[0-9A-Z]{7}$/.test(normalized);
    const isHash = /^[0-9a-fA-F]{64}$/.test(raw);

    if (!isSerial && !isHash) {
        return res.status(400).json({ valid: false, message: 'Invalid certificate identifier format.' });
    }

    if (isSerial) {
        const base = normalized.slice(0, 6);
        const check = normalized.slice(6);
        if (computeCheckDigit(base) !== check) {
            return res.status(400).json({ valid: false, message: 'Invalid serial check digit.' });
        }
    }

    const connection = await db.getConnection();
    try {
        const query = `
            SELECT 
                c.certificate_id,
                c.serial,
                c.certificate_hash,
                c.credential_name,
                c.certificate_type,
                c.issue_date,
                c.field_of_study,
                c.grade_gpa,
                c.metadata,
                c.status,
                c.sharing_enabled,
                CONCAT(s.first_name, ' ', s.last_name) AS student_name,
                s.identity_hash,
                s.primary_identity_type,
                s.photo_path,
                i.institution_name as issuer_name,
                i.institution_type
            FROM certificates c
            JOIN students s ON c.student_id = s.student_id
            JOIN institutions i ON c.issuer_id = i.institution_id
            WHERE ${isSerial ? 'UPPER(c.serial) = UPPER(?)' : 'c.certificate_hash = ?'}
        `;

        const identifier = isSerial ? normalized : raw;
        const [results] = await connection.execute(query, [identifier]);

        if (results.length === 0) {
            return res.status(404).json({ 
                valid: false, 
                message: 'Certificate not found or invalid identifier.' 
            });
        }

        const cert = results[0];

        const ipAddress = req.headers['x-forwarded-for'] || req.ip || null;

        if (!cert.sharing_enabled) {
            await connection.execute(
                `INSERT INTO verification_logs (log_id, certificate_id, verifier_type, verification_result, ip_address) 
                 VALUES (UUID(), ?, 'public', 'private', ?)`,
                [cert.certificate_id, ipAddress]
            );
            return res.status(403).json({
                valid: false,
                message: 'Certificate is private.'
            });
        }

        await connection.execute(
            `INSERT INTO verification_logs (log_id, certificate_id, verifier_type, verification_result, ip_address) 
             VALUES (UUID(), ?, 'public', 'valid', ?)`,
            [cert.certificate_id, ipAddress]
        );

        res.json({
            valid: true,
            data: cert
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Server error during verification' });
    } finally {
        connection.release();
    }
};

module.exports = { verifyCertificate };
