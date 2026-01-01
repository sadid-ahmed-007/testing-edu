const crypto = require('crypto');

const HASH_ALGO = 'sha256';
const AES_ALGO = 'aes-256-cbc';

const generateCertificateHash = (data) => {
    const dataString = JSON.stringify(data);
    return crypto.createHash(HASH_ALGO).update(dataString).digest('hex');
};

const normalizeIdentityNumber = (value) => {
    return String(value || '').trim().replace(/[\s-]/g, '');
};

const isDigitsOnly = (value) => /^\d+$/.test(value);

const isValidIdentityNumber = (value) => {
    const normalized = normalizeIdentityNumber(value);
    if (!normalized || !isDigitsOnly(normalized)) return false;
    return normalized.length === 10 || normalized.length === 13 || normalized.length === 17;
};

const isValidIdentityNumberForType = (type, value) => {
    const normalized = normalizeIdentityNumber(value);
    if (!normalized || !isDigitsOnly(normalized)) return false;
    if (type === 'nid') {
        return normalized.length === 10 || normalized.length === 13;
    }
    if (type === 'birth_certificate') {
        return normalized.length === 17;
    }
    return false;
};

const hashIdentity = (value) => {
    const normalized = normalizeIdentityNumber(value);
    if (!normalized || !isDigitsOnly(normalized)) return null;
    return crypto.createHash(HASH_ALGO).update(normalized).digest('hex');
};

const getAesKey = () => {
    const keyHex = process.env.ENCRYPTION_KEY;
    if (!keyHex || keyHex.length !== 64) {
        throw new Error('ENCRYPTION_KEY must be a 64-hex-character string');
    }
    return Buffer.from(keyHex, 'hex');
};

const encryptValue = (plaintext) => {
    const value = String(plaintext || '');
    const key = getAesKey();
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(AES_ALGO, key, iv);
    const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return { encrypted, iv };
};

const decryptValue = (encrypted, iv) => {
    const key = getAesKey();
    const decipher = crypto.createDecipheriv(AES_ALGO, key, iv);
    const decrypted = Buffer.concat([
        decipher.update(encrypted),
        decipher.final()
    ]);
    return decrypted.toString('utf8');
};

module.exports = {
    generateCertificateHash,
    hashIdentity,
    normalizeIdentityNumber,
    isValidIdentityNumber,
    isValidIdentityNumberForType,
    encryptValue,
    decryptValue
};
