import { useState, useEffect, useContext } from 'react';
import api from '../services/api';
import { toast } from 'react-toastify';
import { Link } from 'react-router-dom';
import InstitutionNavbar from '../components/InstitutionNavbar';
import { AuthContext } from '../context/AuthContext';

const InstitutionStudents = () => {
    const { user } = useContext(AuthContext);
    const institutionType = user?.institution_type || 'UNIVERSITY';
    const [students, setStudents] = useState([]);
    const [programs, setPrograms] = useState([]);
    const [loading, setLoading] = useState(false);
    const [filters, setFilters] = useState({ session: '', department: '', classLevel: '', programId: '' });
    const [enrollData, setEnrollData] = useState({
        identityNumber: '',
        localStudentId: '',
        department: '',
        session: '2024',
        classLevel: '',
        courseName: '',
        programId: '',
        enrollmentDate: new Date().toISOString().split('T')[0]
    });

    const fetchStudents = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (filters.session) params.append('session', filters.session);
            if (filters.department) params.append('department', filters.department);
            if (filters.classLevel) params.append('classLevel', filters.classLevel);
            if (filters.programId) params.append('programId', filters.programId);
            const { data } = await api.get(`/institution/students?${params.toString()}`);
            setStudents(data);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchStudents();
    }, [filters]);

    useEffect(() => {
        const loadPrograms = async () => {
            if (!['UNIVERSITY', 'TRAINING_CENTRE'].includes(institutionType)) {
                setPrograms([]);
                return;
            }
            try {
                const { data } = await api.get('/programs/mine');
                setPrograms(data || []);
            } catch (_) {
                setPrograms([]);
            }
        };
        loadPrograms();
    }, [institutionType]);

    const handleEnroll = async (e) => {
        e.preventDefault();
        if (!enrollData.enrollmentDate) {
            toast.error('Enrollment date is required.');
            return;
        }
        if (['UNIVERSITY', 'TECHNICAL'].includes(institutionType) && !enrollData.department.trim()) {
            toast.error('Department is required for this institution type.');
            return;
        }
        if (['HIGH_SCHOOL', 'COLLEGE', 'MADRASAH'].includes(institutionType) && !enrollData.classLevel.trim()) {
            toast.error('Class/Level is required for this institution type.');
            return;
        }
        if (institutionType === 'TRAINING_CENTRE' && !enrollData.courseName.trim()) {
            toast.error('Course name is required for this institution type.');
            return;
        }
        if (['UNIVERSITY', 'TRAINING_CENTRE'].includes(institutionType) && !enrollData.programId) {
            toast.error('Please select an approved program.');
            return;
        }
        const payload = {
            identityNumber: enrollData.identityNumber,
            localStudentId: enrollData.localStudentId,
            enrollmentDate: enrollData.enrollmentDate,
            session: enrollData.session
        };
        if (['UNIVERSITY', 'TECHNICAL'].includes(institutionType)) {
            payload.department = enrollData.department;
        }
        if (['HIGH_SCHOOL', 'COLLEGE', 'MADRASAH'].includes(institutionType)) {
            payload.classLevel = enrollData.classLevel;
        }
        if (institutionType === 'TRAINING_CENTRE') {
            payload.courseName = enrollData.courseName;
        }
        if (['UNIVERSITY', 'TRAINING_CENTRE'].includes(institutionType)) {
            payload.programId = enrollData.programId;
        }

        try {
            await api.post('/institution/enroll', payload);
            toast.success('Student enrolled successfully');
            setEnrollData({
                ...enrollData,
                identityNumber: '',
                localStudentId: ''
            });
            fetchStudents();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Enrollment Failed');
        }
    };

    return (
        <div className="min-h-screen bg-slate-50">
            <InstitutionNavbar />
            <div className="max-w-6xl mx-auto py-10 px-6">
                <div className="flex justify-between items-center mb-8">
                    <div>
                        <h1 className="text-2xl font-bold text-navy">Student Registry and Enrollment</h1>
                        <p className="text-muted text-sm">Search, enroll, and manage linked students.</p>
                    </div>
                    <Link to="/institution-dashboard" className="text-navy font-semibold underline">
                        {'<- Back to Dashboard'}
                    </Link>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="surface p-6 h-fit">
                        <h2 className="text-lg font-bold text-navy mb-4">Enroll Existing Student</h2>
                        <form onSubmit={handleEnroll} className="space-y-4">
                            <div>
                                <label className="form-label">Student NID / Birth Certificate</label>
                                <input
                                    type="text"
                                    className="form-input mt-2"
                                    placeholder="e.g. 1234567890"
                                    value={enrollData.identityNumber}
                                    onChange={(e) => setEnrollData({ ...enrollData, identityNumber: e.target.value })}
                                    required
                                />
                            </div>
                            <div>
                                <label className="form-label">Local Student ID</label>
                                <input
                                    type="text"
                                    className="form-input mt-2"
                                    placeholder="e.g. CSE-2024-001"
                                    value={enrollData.localStudentId}
                                    onChange={(e) => setEnrollData({ ...enrollData, localStudentId: e.target.value })}
                                    required
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="form-label">Enrollment Date</label>
                                    <input
                                        type="date"
                                        className="form-input mt-2"
                                        value={enrollData.enrollmentDate}
                                        onChange={(e) => setEnrollData({ ...enrollData, enrollmentDate: e.target.value })}
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="form-label">Session</label>
                                    <input
                                        type="text"
                                        className="form-input mt-2"
                                        value={enrollData.session}
                                        onChange={(e) => setEnrollData({ ...enrollData, session: e.target.value })}
                                    />
                                </div>
                            </div>

                            {['UNIVERSITY', 'TECHNICAL'].includes(institutionType) && (
                                <div>
                                    <label className="form-label">Department</label>
                                    <input
                                        type="text"
                                        className="form-input mt-2"
                                        value={enrollData.department}
                                        onChange={(e) => setEnrollData({ ...enrollData, department: e.target.value })}
                                        required
                                    />
                                </div>
                            )}

                            {['HIGH_SCHOOL', 'COLLEGE', 'MADRASAH'].includes(institutionType) && (
                                <div>
                                    <label className="form-label">Class / Level</label>
                                    <input
                                        type="text"
                                        className="form-input mt-2"
                                        value={enrollData.classLevel}
                                        onChange={(e) => setEnrollData({ ...enrollData, classLevel: e.target.value })}
                                        required
                                    />
                                </div>
                            )}

                            {institutionType === 'TRAINING_CENTRE' && (
                                <div>
                                    <label className="form-label">Course Name</label>
                                    <input
                                        type="text"
                                        className="form-input mt-2"
                                        value={enrollData.courseName}
                                        onChange={(e) => setEnrollData({ ...enrollData, courseName: e.target.value })}
                                        required
                                    />
                                </div>
                            )}

                            {['UNIVERSITY', 'TRAINING_CENTRE'].includes(institutionType) && (
                                <div>
                                    <label className="form-label">Approved Program</label>
                                    <select
                                        className="form-select mt-2 bg-white"
                                        value={enrollData.programId}
                                        onChange={(e) => setEnrollData({ ...enrollData, programId: e.target.value })}
                                        disabled={programs.length === 0}
                                        required
                                    >
                                        <option value="">Select program</option>
                                        {programs.map((p) => (
                                            <option key={p.program_id} value={p.program_id}>{p.program_name}</option>
                                        ))}
                                    </select>
                                    {programs.length === 0 && (
                                        <p className="text-xs text-muted mt-2">No approved programs yet. Request one from Programs.</p>
                                    )}
                                </div>
                            )}
                            <button className="btn-primary w-full">Link Student</button>
                        </form>
                    </div>

                    <div className="lg:col-span-2 space-y-4">
                        <div className="surface-soft p-4 flex flex-wrap gap-3 items-center">
                            <span className="text-xs font-bold uppercase text-muted">Filters</span>
                            <input
                                type="text"
                                placeholder="Session (e.g. 2024)"
                                className="form-input max-w-[150px]"
                                onChange={(e) => setFilters({ ...filters, session: e.target.value })}
                            />
                            <input
                                type="text"
                                placeholder="Department"
                                className="form-input max-w-[150px]"
                                onChange={(e) => setFilters({ ...filters, department: e.target.value })}
                            />
                            <input
                                type="text"
                                placeholder="Class / Level"
                                className="form-input max-w-[150px]"
                                onChange={(e) => setFilters({ ...filters, classLevel: e.target.value })}
                            />
                            <input
                                type="text"
                                placeholder="Program ID"
                                className="form-input max-w-[150px]"
                                onChange={(e) => setFilters({ ...filters, programId: e.target.value })}
                            />
                        </div>

                        <div className="surface overflow-hidden">
                            <table className="w-full text-left">
                                <thead className="bg-slate-100 text-xs uppercase text-slate-500">
                                    <tr>
                                        <th className="p-3">Photo</th>
                                        <th className="p-3">Full Name</th>
                                        <th className="p-3">Local ID</th>
                                        <th className="p-3">Dept / Session</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {loading ? (
                                        <tr><td colSpan="4" className="p-4 text-center text-muted">Loading...</td></tr>
                                    ) : students.length === 0 ? (
                                        <tr><td colSpan="4" className="p-8 text-center text-muted">No students found for this filter.</td></tr>
                                    ) : (
                                        students.map((student, idx) => (
                                            <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50">
                                                <td className="p-3">
                                                    {student.photo_path ? (
                                                        <img
                                                            src={`http://localhost:5000${student.photo_path}`}
                                                            className="w-8 h-8 rounded-full object-cover"
                                                        />
                                                    ) : (
                                                        <span className="text-muted text-xs">N/A</span>
                                                    )}
                                                </td>
                                                <td className="p-3 font-medium text-slate-800">{student.full_name}</td>
                                                <td className="p-3 font-mono text-navy">{student.local_student_id}</td>
                                                <td className="p-3 text-sm text-muted">{student.department} ({student.session_year})</td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default InstitutionStudents;
