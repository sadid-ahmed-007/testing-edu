import { useEffect, useState, useContext } from 'react';
import InstitutionNavbar from '../components/InstitutionNavbar';
import { AuthContext } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import api from '../services/api';

const InstitutionDashboard = () => {
    const { user } = useContext(AuthContext);
    const [stats, setStats] = useState({ enrolledStudents: 0, certificatesIssued: 0, pendingProgramRequests: 0 });

    useEffect(() => {
        const loadStats = async () => {
            try {
                const { data } = await api.get('/institution/stats');
                setStats(data);
            } catch (_) {
                setStats({ enrolledStudents: 0, certificatesIssued: 0, pendingProgramRequests: 0 });
            }
        };
        loadStats();
    }, []);

    return (
        <div className="min-h-screen bg-slate-50">
            <InstitutionNavbar />

            <div className="max-w-7xl mx-auto py-12 px-6">
                <div className="mb-10">
                    <h1 className="text-3xl font-bold text-navy">Welcome, {user?.institution_name}</h1>
                    <p className="text-muted">Manage your academic registry securely.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
                    <div className="surface p-6">
                        <p className="text-sm text-muted">Enrolled Students</p>
                        <p className="text-3xl font-bold text-navy mt-2">{stats.enrolledStudents}</p>
                    </div>
                    <div className="surface p-6">
                        <p className="text-sm text-muted">Certificates Issued</p>
                        <p className="text-3xl font-bold text-navy mt-2">{stats.certificatesIssued}</p>
                    </div>
                    <div className="surface p-6">
                        <p className="text-sm text-muted">Pending Program Requests</p>
                        <p className="text-3xl font-bold text-navy mt-2">{stats.pendingProgramRequests}</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <Link to="/institution-students" className="surface p-8 transition hover:-translate-y-1">
                        <h2 className="text-2xl font-bold text-navy">Student Registry</h2>
                        <p className="text-muted mt-2">
                            Enroll students, view class lists, and manage identity-linked profiles.
                        </p>
                        <div className="mt-6 text-navy font-bold underline">Manage Students</div>
                    </Link>

                    <Link to="/issue-certificate" className="surface p-8 transition hover:-translate-y-1">
                        <h2 className="text-2xl font-bold text-navy">Issue Credentials</h2>
                        <p className="text-muted mt-2">
                            Issue verified certificates to enrolled students.
                        </p>
                        <div className="mt-6 text-navy font-bold underline">Issue Now</div>
                    </Link>

                    <Link to="/institution-programs" className="surface p-8 transition hover:-translate-y-1">
                        <h2 className="text-2xl font-bold text-navy">Programs and Approvals</h2>
                        <p className="text-muted mt-2">
                            Manage approved programs and submit new requests.
                        </p>
                        <div className="mt-6 text-navy font-bold underline">View Programs</div>
                    </Link>

                    <Link to="/institution-issues" className="surface p-8 transition hover:-translate-y-1">
                        <h2 className="text-2xl font-bold text-navy">Issue Reports</h2>
                        <p className="text-muted mt-2">
                            Report technical issues or data discrepancies.
                        </p>
                        <div className="mt-6 text-navy font-bold underline">Report Issue</div>
                    </Link>

                    <Link to="/institution-profile" className="surface p-8 transition hover:-translate-y-1">
                        <h2 className="text-2xl font-bold text-navy">Institution Profile</h2>
                        <p className="text-muted mt-2">
                            Update authority name, signature, and official details.
                        </p>
                        <div className="mt-6 text-navy font-bold underline">Update Profile</div>
                    </Link>
                </div>
            </div>
        </div>
    );
};

export default InstitutionDashboard;
