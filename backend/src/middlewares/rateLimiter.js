// Lightweight in-memory rate limiter (IP-based, fixed window)
// Not production-cluster safe but sufficient for single-node deployments.

const buckets = new Map();

const createRateLimiter = ({ windowMs, max, message, skip }) => {
    return (req, res, next) => {
        if (typeof skip === 'function' && skip(req)) {
            return next();
        }
        const key = req.ip || req.connection.remoteAddress || 'unknown';
        const now = Date.now();
        const bucket = buckets.get(key) || { start: now, count: 0 };

        if (now - bucket.start >= windowMs) {
            bucket.start = now;
            bucket.count = 0;
        }

        bucket.count += 1;
        buckets.set(key, bucket);

        if (bucket.count > max) {
            return res.status(429).json({ message: message || 'Too many requests. Please try again later.' });
        }

        next();
    };
};

const loginLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: 'Too many login attempts. Try again in 15 minutes.'
});

const registerLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: 'Too many registration attempts. Try again later.'
});

const apiLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 200,
    message: 'Too many requests. Slow down and try again shortly.',
    skip: (req) => req.path && req.path.startsWith('/api/v1/auth/register')
});

const verifyLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 20,
    message: 'Too many verification attempts. Please wait a minute.'
});

module.exports = {
    createRateLimiter,
    loginLimiter,
    registerLimiter,
    apiLimiter,
    verifyLimiter
};
