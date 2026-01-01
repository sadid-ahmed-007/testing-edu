import { useState, useContext } from 'react';
import api from '../services/api';
import { AuthContext } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-toastify';

const Login = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const { login } = useContext(AuthContext);
    const navigate = useNavigate();

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const { data } = await api.post('/auth/login', { email, password });

            login(data.data.token, {
                id: data.data.user_id,
                email: data.data.email,
                role: data.data.role,
                institution_name: data.data.institution_name,
                institution_type: data.data.institution_type,
                can_issue: data.data.can_issue
            });

            toast.success('Login Successful!');

            if (data.data.role === 'institution') {
                navigate('/institution-dashboard');
            } else if (data.data.role === 'student') {
                navigate('/student-dashboard');
            } else if (data.data.role === 'admin') {
                navigate('/admin-dashboard');
            }
        } catch (error) {
            toast.error(error.response?.data?.message || 'Login Failed');
        }
    };

    return (
        <div className="app-shell flex items-center justify-center px-6 py-12">
            <div className="surface w-full max-w-5xl grid md:grid-cols-2 overflow-hidden relative z-10">
                <div className="bg-navy text-white p-8 md:p-10 flex flex-col justify-between">
                    <div>
                        <p className="text-xs uppercase tracking-widest text-white/70">EduAuth Registry</p>
                        <h1 className="text-3xl font-bold mt-3">Welcome back</h1>
                        <p className="text-sm text-white/80 mt-3">
                            Secure verification for students, institutions, and recruiters. Sign in to manage your credentials.
                        </p>
                    </div>
                    <div className="mt-8 space-y-2 text-xs text-white/70">
                        <p>Secure identity hashing</p>
                        <p>Admin-approved governance</p>
                        <p>QR and serial verification</p>
                    </div>
                </div>
                <div className="p-8 md:p-10">
                    <h2 className="text-2xl font-bold text-navy mb-2">Sign in</h2>
                    <p className="text-sm text-muted mb-6">Access your dashboard and verified credentials.</p>
                    <form onSubmit={handleSubmit} className="space-y-4">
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
                        <div>
                            <label className="form-label">Password</label>
                            <input
                                type="password"
                                className="form-input mt-2"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                            />
                        </div>
                        <button className="btn-primary w-full">Sign In</button>
                    </form>

                    <div className="mt-6 text-sm text-muted">
                        <div className="flex items-center justify-between">
                            <Link to="/register" className="text-navy font-semibold underline">
                                Create account
                            </Link>
                            <Link to="/forgot-password" className="text-navy font-semibold underline">
                                Forgot password?
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Login;
