const db = require('../config/db');

// Base36 alphabet
const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

// Convert number to base36 and pad to length 6
const toBase36Padded = (num) => {
    let n = BigInt(num);
    let result = '';
    while (n > 0) {
        const rem = Number(n % 36n);
        result = ALPHABET[rem] + result;
        n = n / 36n;
    }
    return result.padStart(6, '0');
};

// Weighted check digit: simple positional weights, then mod 36
const computeCheckDigit = (basePart) => {
    const weights = [3, 5, 7, 11, 13, 17];
    let sum = 0;
    for (let i = 0; i < basePart.length; i++) {
        const char = basePart[i];
        const value = ALPHABET.indexOf(char);
        sum += value * weights[i % weights.length];
    }
    const check = sum % 36;
    return ALPHABET[check];
};

// Transaction-safe serial generator (optionally reuse existing connection)
const generateSerial = async (existingConnection) => {
    const connection = existingConnection || await db.getConnection();
    const shouldManageTx = !existingConnection;
    try {
        if (shouldManageTx) {
            await connection.beginTransaction();
        }
        const [result] = await connection.execute(
            'INSERT INTO certificate_sequences () VALUES ()'
        );
        const sequenceNumber = result.insertId;
        const basePart = toBase36Padded(sequenceNumber).toUpperCase();
        const checkDigit = computeCheckDigit(basePart);
        const serial = `${basePart}${checkDigit}`;
        if (shouldManageTx) {
            await connection.commit();
        }
        return { sequenceNumber, serial };
    } catch (error) {
        if (shouldManageTx) {
            await connection.rollback();
        }
        throw error;
    } finally {
        if (!existingConnection) {
            connection.release();
        }
    }
};

module.exports = {
    generateSerial,
    computeCheckDigit,
    toBase36Padded
};
