import { useEffect, useState } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../services/api';

const VerifyEmail = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const [status, setStatus] = useState('pending');

    useEffect(() => {
        const token = searchParams.get('token');
        if (!token) {
            setStatus('error');
            return;
        }
        const run = async () => {
            try {
                await api.post('/auth/verify-email', { token });
                setStatus('success');
                toast.success('Email verified. You can now login after approval.');
                setTimeout(() => navigate('/login'), 1500);
            } catch (err) {
                setStatus('error');
                toast.error(err.response?.data?.message || 'Verification failed');
            }
        };
        run();
    }, [searchParams, navigate]);

    return (
        <div className="app-shell flex items-center justify-center px-6 py-12">
            <div className="surface w-full max-w-lg p-8 text-center relative z-10">
                {status === 'pending' && (
                    <>
                        <div className="badge badge-info mx-auto mb-4">Verifying</div>
                        <p className="text-muted">We are confirming your email. Please wait a moment.</p>
                    </>
                )}
                {status === 'success' && (
                    <>
                        <div className="badge badge-success mx-auto mb-4">Verified</div>
                        <p className="text-navy font-bold">Email verified successfully.</p>
                        <p className="text-sm text-muted mt-2">Redirecting you to login.</p>
                    </>
                )}
                {status === 'error' && (
                    <>
                        <div className="badge badge-warning mx-auto mb-4">Verification failed</div>
                        <p className="text-sm text-muted">The verification link is invalid or expired.</p>
                        <div className="mt-4">
                            <Link to="/login" className="text-navy font-semibold underline">Back to Login</Link>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default VerifyEmail;
