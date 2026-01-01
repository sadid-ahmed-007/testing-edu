import { useState, useEffect } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../services/api';
import PasswordStrength from '../components/PasswordStrength';

const ResetPassword = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const [token, setToken] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [showRules, setShowRules] = useState(false);

    useEffect(() => {
        const t = searchParams.get('token');
        if (t) setToken(t);
    }, [searchParams]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!token) {
            toast.error('Reset token missing');
            return;
        }
        if (password !== confirmPassword) {
            toast.error('Passwords do not match');
            return;
        }
        setLoading(true);
        try {
            await api.post('/auth/reset-password', { token, password });
            toast.success('Password reset successful. Please login.');
            navigate('/login');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to reset password');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="app-shell flex items-center justify-center px-6 py-12">
            <div className="surface w-full max-w-xl p-8 relative z-10">
                <h2 className="text-2xl font-bold text-navy">Create a new password</h2>
                <p className="text-sm text-muted mt-2">
                    Choose a strong password that meets all requirements below.
                </p>
                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                    <div>
                        <label className="form-label">New Password</label>
                        <div
                            className="relative mt-2"
                            onFocus={() => setShowRules(true)}
                            onBlur={(e) => {
                                if (!e.currentTarget.contains(e.relatedTarget)) {
                                    setShowRules(false);
                                }
                            }}
                        >
                            <input
                                type={showPassword ? 'text' : 'password'}
                                className="form-input pr-16"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                            />
                            <button
                                type="button"
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-navy"
                                onClick={() => setShowPassword((prev) => !prev)}
                            >
                                {showPassword ? 'Hide' : 'Show'}
                            </button>
                            {showRules && (
                                <div className="absolute left-0 top-full mt-2 z-20">
                                    <PasswordStrength password={password} variant="popover" />
                                </div>
                            )}
                        </div>
                    </div>
                    <div>
                        <label className="form-label">Confirm Password</label>
                        <div className="relative mt-2">
                            <input
                                type={showConfirm ? 'text' : 'password'}
                                className="form-input pr-16"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                required
                            />
                            <button
                                type="button"
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-navy"
                                onClick={() => setShowConfirm((prev) => !prev)}
                            >
                                {showConfirm ? 'Hide' : 'Show'}
                            </button>
                        </div>
                        {confirmPassword.length > 0 && password === confirmPassword && (
                            <p className="text-xs text-green-600 mt-2">Match</p>
                        )}
                        {confirmPassword.length > 0 && password !== confirmPassword && (
                            <p className="text-xs text-red-600 mt-2">No match</p>
                        )}
                    </div>
                    <button
                        disabled={loading}
                        className={`btn-primary w-full ${loading ? 'opacity-70 cursor-not-allowed' : ''}`}
                    >
                        {loading ? 'Resetting...' : 'Reset Password'}
                    </button>
                </form>
                <div className="mt-6 text-center text-sm text-muted">
                    <Link to="/login" className="text-navy font-semibold underline">Back to Login</Link>
                </div>
            </div>
        </div>
    );
};

export default ResetPassword;
