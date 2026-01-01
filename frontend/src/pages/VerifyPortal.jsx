import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Scanner } from '@yudiel/react-qr-scanner';

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const weights = [3, 5, 7, 11, 13, 17];

const computeCheckDigit = (basePart) => {
    let sum = 0;
    for (let i = 0; i < basePart.length; i++) {
        const value = ALPHABET.indexOf(basePart[i]);
        sum += value * weights[i % weights.length];
    }
    return ALPHABET[sum % 36];
};

const isValidSerial = (serial) => {
    if (!serial || serial.length !== 7) return false;
    const base = serial.slice(0, 6);
    const check = serial.slice(6);
    return computeCheckDigit(base) === check;
};

const VerifyPortal = () => {
    const navigate = useNavigate();
    const [serial, setSerial] = useState('');
    const [error, setError] = useState('');
    const [showScanner, setShowScanner] = useState(false);

    const handleSubmit = (e) => {
        e.preventDefault();
        const normalized = serial.toUpperCase().replace(/\s/g, '');
        if (!isValidSerial(normalized)) {
            setError('Invalid serial format or check digit.');
            return;
        }
        setError('');
        navigate(`/verify/${normalized}`);
    };

    return (
        <div className="app-shell">
            <div className="max-w-6xl mx-auto px-6 py-12 relative z-10">
                <div className="mb-8">
                    <Link to="/" className="text-navy font-semibold underline">{'<- Back to Home'}</Link>
                </div>

                <div className="surface p-8 md:p-10 grid lg:grid-cols-[1.2fr_1fr] gap-8">
                    <div>
                        <h1 className="text-3xl font-bold text-navy">Public Certificate Verification</h1>
                        <p className="text-sm text-muted mt-2">
                            Enter the 7-character serial shown on the certificate, or scan the QR code.
                        </p>

                        <form onSubmit={handleSubmit} className="mt-6 space-y-3">
                            <label className="form-label">Certificate Serial</label>
                            <div className="flex flex-col md:flex-row gap-3">
                                <input
                                    type="text"
                                    value={serial}
                                    onChange={(e) => setSerial(e.target.value)}
                                    placeholder="A7K9M3X"
                                    className="form-input uppercase tracking-widest"
                                    maxLength={7}
                                />
                                <button className="btn-primary w-full md:w-auto">Verify</button>
                            </div>
                            {error && <p className="text-red-600 text-sm">{error}</p>}
                        </form>

                        <div className="mt-6 surface-soft p-4 text-xs text-muted">
                            Tip: The last character is a check digit to prevent typing errors.
                        </div>
                    </div>

                    <div>
                        <div className="flex items-center justify-between">
                            <h2 className="text-lg font-bold text-navy">QR Scan</h2>
                            <button
                                onClick={() => setShowScanner((prev) => !prev)}
                                className="text-sm text-navy underline"
                            >
                                {showScanner ? 'Hide Scanner' : 'Open Scanner'}
                            </button>
                        </div>
                        {showScanner ? (
                            <div className="mt-4 surface-soft p-3">
                                <Scanner
                                    constraints={{ facingMode: 'environment' }}
                                    onScan={(detectedCodes) => {
                                        const value = detectedCodes?.[0]?.rawValue;
                                        if (!value) return;
                                        const cleaned = value.split('/').pop().split('?')[0].toUpperCase();
                                        setSerial(cleaned);
                                        setShowScanner(false);
                                    }}
                                    onError={() => {
                                        // ignore scan errors
                                    }}
                                    styles={{ container: { width: '100%' } }}
                                />
                            </div>
                        ) : (
                            <div className="mt-4 surface-soft p-6 text-xs text-muted">
                                Enable your camera to scan QR codes from certificates.
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default VerifyPortal;
