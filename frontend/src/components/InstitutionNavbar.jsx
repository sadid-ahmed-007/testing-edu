import { Link, useNavigate } from 'react-router-dom';
import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';

const InstitutionNavbar = () => {
    const { logout, user } = useContext(AuthContext);
    const navigate = useNavigate();

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    return (
        <nav className="bg-navy text-white shadow-lg">
            <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-8">
                    <Link to="/institution-dashboard" className="text-lg font-bold tracking-wide">
                        EduAuth {user?.institution_name || 'Institution Portal'}
                    </Link>
                    <div className="hidden lg:flex items-center gap-3 text-sm text-white/80">
                        <Link to="/institution-dashboard" className="hover:text-white">Dashboard</Link>
                        <Link to="/institution-students" className="hover:text-white">Students</Link>
                        <Link to="/issue-certificate" className="hover:text-white">Issue Certificate</Link>
                        <Link to="/institution-programs" className="hover:text-white">Programs</Link>
                        <Link to="/institution-issues" className="hover:text-white">Issues</Link>
                        <Link to="/institution-profile" className="hover:text-white">Profile</Link>
                    </div>
                </div>
                <button onClick={handleLogout} className="btn-danger text-sm">
                    Logout
                </button>
            </div>
        </nav>
    );
};

export default InstitutionNavbar;
