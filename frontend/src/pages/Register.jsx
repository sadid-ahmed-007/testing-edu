import { useState, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../services/api';
import { toast } from 'react-toastify';
import PasswordStrength from '../components/PasswordStrength';

const institutionTypes = [
    'HIGH_SCHOOL',
    'COLLEGE',
    'TECHNICAL',
    'MADRASAH',
    'UNIVERSITY',
    'TRAINING_CENTRE'
];

const boards = [
    'COMILLA',
    'DHAKA',
    'DINAJPUR',
    'JESSORE',
    'MYMENSINGH',
    'RAJSHAHI',
    'SYLHET',
    'MADRASAH',
    'TECHNICAL'
];

const Register = () => {
    const navigate = useNavigate();
    const [role, setRole] = useState('student');
    const [loading, setLoading] = useState(false);
    const [showStudentPassword, setShowStudentPassword] = useState(false);
    const [showStudentConfirm, setShowStudentConfirm] = useState(false);
    const [showInstitutionPassword, setShowInstitutionPassword] = useState(false);
    const [showInstitutionConfirm, setShowInstitutionConfirm] = useState(false);
    const [showStudentRules, setShowStudentRules] = useState(false);
    const [showInstitutionRules, setShowInstitutionRules] = useState(false);

    const [studentForm, setStudentForm] = useState({
        email: '',
        password: '',
        confirmPassword: '',
        firstName: '',
        middleName: '',
        lastName: '',
        dateOfBirth: '',
        identityType: 'nid',
        identityNumber: '',
        fatherName: '',
        motherName: '',
        phone: '',
        presentAddress: ''
    });
    const [studentPhoto, setStudentPhoto] = useState(null);
    const [identityDoc, setIdentityDoc] = useState(null);

    const [institutionForm, setInstitutionForm] = useState({
        email: '',
        password: '',
        confirmPassword: '',
        institutionName: '',
        institutionType: 'HIGH_SCHOOL',
        board: '',
        eiin: '',
        registrationNumber: '',
        phone: '',
        address: ''
    });

    const effectiveBoardOptions = useMemo(() => {
        if (institutionForm.institutionType === 'MADRASAH') return ['MADRASAH'];
        if (institutionForm.institutionType === 'TECHNICAL') return ['TECHNICAL'];
        if (['UNIVERSITY', 'TRAINING_CENTRE'].includes(institutionForm.institutionType)) return [''];
        return boards.filter((b) => !['MADRASAH', 'TECHNICAL'].includes(b));
    }, [institutionForm.institutionType]);

    const handleStudentChange = (e) => setStudentForm({ ...studentForm, [e.target.name]: e.target.value });
    const handleInstitutionChange = (e) => setInstitutionForm({ ...institutionForm, [e.target.name]: e.target.value });

    const validateStudent = () => {
        if (!studentPhoto) return 'Profile photo is required.';
        if (!identityDoc) return 'NID/Birth Certificate scan is required.';
        if (studentForm.password !== studentForm.confirmPassword) return 'Passwords do not match.';
        return null;
    };

    const validateInstitution = () => {
        if (institutionForm.password !== institutionForm.confirmPassword) return 'Passwords do not match.';
        if (institutionForm.institutionType === 'MADRASAH' && institutionForm.board !== 'MADRASAH') return 'Madrasah must use MADRASAH board.';
        if (institutionForm.institutionType === 'TECHNICAL' && institutionForm.board !== 'TECHNICAL') return 'Technical must use TECHNICAL board.';
        if (['UNIVERSITY', 'TRAINING_CENTRE'].includes(institutionForm.institutionType) && institutionForm.board) return 'University/Training Centre should not select a board.';
        if (['HIGH_SCHOOL', 'COLLEGE', 'MADRASAH', 'TECHNICAL'].includes(institutionForm.institutionType) && !institutionForm.eiin) return 'EIIN is required for this type.';
        if (['UNIVERSITY', 'TRAINING_CENTRE'].includes(institutionForm.institutionType) && !institutionForm.registrationNumber) return 'Registration number is required for this type.';
        return null;
    };

    const studentMatch = studentForm.confirmPassword.length > 0
        && studentForm.password === studentForm.confirmPassword;
    const studentMismatch = studentForm.confirmPassword.length > 0
        && studentForm.password !== studentForm.confirmPassword;
    const institutionMatch = institutionForm.confirmPassword.length > 0
        && institutionForm.password === institutionForm.confirmPassword;
    const institutionMismatch = institutionForm.confirmPassword.length > 0
        && institutionForm.password !== institutionForm.confirmPassword;

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const data = new FormData();
            if (role === 'student') {
                const err = validateStudent();
                if (err) throw new Error(err);
                Object.entries({
                    role: 'student',
                    email: studentForm.email,
                    password: studentForm.password,
                    confirmPassword: studentForm.confirmPassword,
                    firstName: studentForm.firstName,
                    middleName: studentForm.middleName,
                    lastName: studentForm.lastName,
                    dateOfBirth: studentForm.dateOfBirth,
                    primaryIdentityType: studentForm.identityType,
                    identityNumber: studentForm.identityNumber,
                    fatherName: studentForm.fatherName,
                    motherName: studentForm.motherName,
                    phone: studentForm.phone,
                    presentAddress: studentForm.presentAddress
                }).forEach(([k, v]) => data.append(k, v || ''));
                if (studentPhoto) data.append('studentPhoto', studentPhoto);
                if (identityDoc) data.append('nidOrBirthCertImage', identityDoc);
            } else {
                const err = validateInstitution();
                if (err) throw new Error(err);
                Object.entries({
                    role: 'institution',
                    email: institutionForm.email,
                    password: institutionForm.password,
                    confirmPassword: institutionForm.confirmPassword,
                    institutionName: institutionForm.institutionName,
                    institutionType: institutionForm.institutionType,
                    board: institutionForm.board || '',
                    eiin: institutionForm.eiin,
                    registrationNumber: institutionForm.registrationNumber,
                    phone: institutionForm.phone,
                    address: institutionForm.address
                }).forEach(([k, v]) => data.append(k, v || ''));
            }

            await api.post('/auth/register', data);
            toast.success('Registration submitted. Check email to verify, then wait for admin approval.');
            navigate('/login');
        } catch (error) {
            console.error(error);
            toast.error(error.response?.data?.message || error.message || 'Registration failed');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="app-shell py-12 px-6">
            <div className="max-w-6xl mx-auto relative z-10">
                <div className="surface grid lg:grid-cols-[1fr_2fr] gap-0 overflow-hidden">
                    <div className="bg-navy text-white p-8 lg:p-10">
                        <p className="text-xs uppercase tracking-widest text-white/70">Create Account</p>
                        <h1 className="text-3xl font-bold mt-4">Welcome to EduAuth Registry</h1>
                        
                    </div>
                    <div className="p-8 lg:p-10">
                        <div className="flex items-center justify-between gap-4 mb-6">
                            <h2 className="text-2xl font-bold text-navy">Registration</h2>
                            <div className="inline-flex bg-slate-100 rounded-full p-1 text-xs font-bold">
                                <button
                                    className={`px-4 py-2 rounded-full ${role === 'student' ? 'bg-white shadow text-navy' : 'text-muted'}`}
                                    onClick={() => setRole('student')}
                                    type="button"
                                >
                                    Student
                                </button>
                                <button
                                    className={`px-4 py-2 rounded-full ${role === 'institution' ? 'bg-white shadow text-navy' : 'text-muted'}`}
                                    onClick={() => setRole('institution')}
                                    type="button"
                                >
                                    Institution
                                </button>
                            </div>
                        </div>

                        <form onSubmit={handleSubmit} encType="multipart/form-data" className="space-y-6">
                            {role === 'student' ? (
                                <div className="grid md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="form-label">Email</label>
                                        <input name="email" type="email" value={studentForm.email} onChange={handleStudentChange} className="form-input mt-2" required />
                                    </div>
                                    <div>
                                        <label className="form-label">Phone</label>
                                        <input name="phone" type="text" value={studentForm.phone} onChange={handleStudentChange} className="form-input mt-2" required />
                                    </div>
                                    <div>
                                        <label className="form-label">Password</label>
                                        <div
                                            className="relative mt-2"
                                            onFocus={() => setShowStudentRules(true)}
                                            onBlur={(e) => {
                                                if (!e.currentTarget.contains(e.relatedTarget)) {
                                                    setShowStudentRules(false);
                                                }
                                            }}
                                        >
                                            <input
                                                name="password"
                                                type={showStudentPassword ? 'text' : 'password'}
                                                value={studentForm.password}
                                                onChange={handleStudentChange}
                                                className="form-input pr-16"
                                                required
                                            />
                                            <button
                                                type="button"
                                                className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-navy"
                                                onClick={() => setShowStudentPassword((prev) => !prev)}
                                            >
                                                {showStudentPassword ? 'Hide' : 'Show'}
                                            </button>
                                            {showStudentRules && (
                                                <div className="absolute left-0 top-full mt-2 z-20">
                                                    <PasswordStrength password={studentForm.password} variant="popover" />
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <div>
                                        <label className="form-label">Confirm Password</label>
                                        <div className="relative mt-2">
                                            <input
                                                name="confirmPassword"
                                                type={showStudentConfirm ? 'text' : 'password'}
                                                value={studentForm.confirmPassword}
                                                onChange={handleStudentChange}
                                                className="form-input pr-16"
                                                required
                                            />
                                            <button
                                                type="button"
                                                className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-navy"
                                                onClick={() => setShowStudentConfirm((prev) => !prev)}
                                            >
                                                {showStudentConfirm ? 'Hide' : 'Show'}
                                            </button>
                                        </div>
                                        {studentMatch && (
                                            <p className="text-xs text-green-600 mt-2">Match</p>
                                        )}
                                        {studentMismatch && (
                                            <p className="text-xs text-red-600 mt-2">No match</p>
                                        )}
                                    </div>
                                    <div>
                                        <label className="form-label">First Name</label>
                                        <input name="firstName" type="text" value={studentForm.firstName} onChange={handleStudentChange} className="form-input mt-2" required />
                                    </div>
                                    <div>
                                        <label className="form-label">Middle Name (optional)</label>
                                        <input name="middleName" type="text" value={studentForm.middleName} onChange={handleStudentChange} className="form-input mt-2" />
                                    </div>
                                    <div>
                                        <label className="form-label">Last Name</label>
                                        <input name="lastName" type="text" value={studentForm.lastName} onChange={handleStudentChange} className="form-input mt-2" required />
                                    </div>
                                    <div>
                                        <label className="form-label">Date of Birth</label>
                                        <input name="dateOfBirth" type="date" value={studentForm.dateOfBirth} onChange={handleStudentChange} className="form-input mt-2" required />
                                    </div>
                                    <div>
                                        <label className="form-label">Father Name</label>
                                        <input name="fatherName" type="text" value={studentForm.fatherName} onChange={handleStudentChange} className="form-input mt-2" required />
                                    </div>
                                    <div>
                                        <label className="form-label">Mother Name</label>
                                        <input name="motherName" type="text" value={studentForm.motherName} onChange={handleStudentChange} className="form-input mt-2" required />
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className="form-label">Present Address</label>
                                        <textarea name="presentAddress" rows="2" value={studentForm.presentAddress} onChange={handleStudentChange} className="form-textarea mt-2" required />
                                    </div>
                                    <div>
                                        <label className="form-label">Identity Type</label>
                                        <select name="identityType" value={studentForm.identityType} onChange={handleStudentChange} className="form-select mt-2 bg-white">
                                            <option value="nid">NID</option>
                                            <option value="birth_certificate">Birth Certificate</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="form-label">Identity Number</label>
                                        <input name="identityNumber" type="text" value={studentForm.identityNumber} onChange={handleStudentChange} className="form-input mt-2" required />
                                    </div>
                                    <div>
                                        <label className="form-label">Profile Photo (max 500KB)</label>
                                        <input type="file" accept="image/*" onChange={(e) => setStudentPhoto(e.target.files[0])} className="mt-2" required />
                                    </div>
                                    <div>
                                        <label className="form-label">NID/Birth Certificate Scan (max 2MB)</label>
                                        <input type="file" accept="image/*,.pdf" onChange={(e) => setIdentityDoc(e.target.files[0])} className="mt-2" required />
                                    </div>
                                </div>
                            ) : (
                                <div className="grid md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="form-label">Email</label>
                                        <input name="email" type="email" value={institutionForm.email} onChange={handleInstitutionChange} className="form-input mt-2" required />
                                    </div>
                                    <div>
                                        <label className="form-label">Phone</label>
                                        <input name="phone" type="text" value={institutionForm.phone} onChange={handleInstitutionChange} className="form-input mt-2" required />
                                    </div>
                                    <div>
                                        <label className="form-label">Password</label>
                                        <div
                                            className="relative mt-2"
                                            onFocus={() => setShowInstitutionRules(true)}
                                            onBlur={(e) => {
                                                if (!e.currentTarget.contains(e.relatedTarget)) {
                                                    setShowInstitutionRules(false);
                                                }
                                            }}
                                        >
                                            <input
                                                name="password"
                                                type={showInstitutionPassword ? 'text' : 'password'}
                                                value={institutionForm.password}
                                                onChange={handleInstitutionChange}
                                                className="form-input pr-16"
                                                required
                                            />
                                            <button
                                                type="button"
                                                className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-navy"
                                                onClick={() => setShowInstitutionPassword((prev) => !prev)}
                                            >
                                                {showInstitutionPassword ? 'Hide' : 'Show'}
                                            </button>
                                            {showInstitutionRules && (
                                                <div className="absolute left-0 top-full mt-2 z-20">
                                                    <PasswordStrength password={institutionForm.password} variant="popover" />
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <div>
                                        <label className="form-label">Confirm Password</label>
                                        <div className="relative mt-2">
                                            <input
                                                name="confirmPassword"
                                                type={showInstitutionConfirm ? 'text' : 'password'}
                                                value={institutionForm.confirmPassword}
                                                onChange={handleInstitutionChange}
                                                className="form-input pr-16"
                                                required
                                            />
                                            <button
                                                type="button"
                                                className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-navy"
                                                onClick={() => setShowInstitutionConfirm((prev) => !prev)}
                                            >
                                                {showInstitutionConfirm ? 'Hide' : 'Show'}
                                            </button>
                                        </div>
                                        {institutionMatch && (
                                            <p className="text-xs text-green-600 mt-2">Match</p>
                                        )}
                                        {institutionMismatch && (
                                            <p className="text-xs text-red-600 mt-2">No match</p>
                                        )}
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className="form-label">Institution Name</label>
                                        <input name="institutionName" type="text" value={institutionForm.institutionName} onChange={handleInstitutionChange} className="form-input mt-2" required />
                                    </div>
                                    <div>
                                        <label className="form-label">Institution Type</label>
                                        <select name="institutionType" value={institutionForm.institutionType} onChange={handleInstitutionChange} className="form-select mt-2 bg-white">
                                            {institutionTypes.map((t) => (
                                                <option key={t} value={t}>{t}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="form-label">Board</label>
                                        <select
                                            name="board"
                                            value={institutionForm.board}
                                            onChange={handleInstitutionChange}
                                            className="form-select mt-2 bg-white"
                                            disabled={['UNIVERSITY', 'TRAINING_CENTRE'].includes(institutionForm.institutionType)}
                                        >
                                            <option value="">Not Applicable</option>
                                            {effectiveBoardOptions.map((b) => (
                                                <option key={b} value={b}>{b || 'Not Applicable'}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="form-label">EIIN (school/college/madrasah/technical)</label>
                                        <input name="eiin" type="text" value={institutionForm.eiin} onChange={handleInstitutionChange} className="form-input mt-2" />
                                    </div>
                                    <div>
                                        <label className="form-label">Registration Number (university/training)</label>
                                        <input name="registrationNumber" type="text" value={institutionForm.registrationNumber} onChange={handleInstitutionChange} className="form-input mt-2" />
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className="form-label">Address</label>
                                        <textarea name="address" rows="2" value={institutionForm.address} onChange={handleInstitutionChange} className="form-textarea mt-2" required />
                                    </div>
                                    
                                </div>
                            )}

                            <button
                                disabled={loading}
                                className={`btn-primary w-full ${loading ? 'opacity-70 cursor-not-allowed' : ''}`}
                            >
                                {loading ? 'Submitting...' : 'Register'}
                            </button>
                        </form>

                        <div className="mt-6 text-center text-sm text-muted">
                            Already have an account? <Link to="/login" className="text-navy font-semibold underline">Login here</Link>.
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Register;
