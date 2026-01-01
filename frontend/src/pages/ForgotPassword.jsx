import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../services/api';

const ForgotPassword = () => {
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            await api.post('/auth/request-password-reset', { email });
            toast.success('If this email exists, a reset link was sent.');
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to request reset');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="app-shell flex items-center justify-center px-6 py-12">
            <div className="surface w-full max-w-xl p-8 relative z-10">
                <h2 className="text-2xl font-bold text-navy">Reset your password</h2>
                <p className="text-sm text-muted mt-2">
                    Enter the email tied to your account. We will send a password reset link.
                </p>
                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                    <div>
                        <label className="form-label">Email</label>
                        <input
                            type="email"
                            className="form-input mt-2"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                    </div>
                    <button
                        disabled={loading}
                        className={`btn-primary w-full ${loading ? 'opacity-70 cursor-not-allowed' : ''}`}
                    >
                        {loading ? 'Requesting...' : 'Send Reset Link'}
                    </button>
                </form>
                <div className="mt-6 text-center text-sm text-muted">
                    <Link to="/login" className="text-navy font-semibold underline">Back to Login</Link>
                </div>
            </div>
        </div>
    );
};

export default ForgotPassword;
