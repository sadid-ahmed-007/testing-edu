import { useEffect, useState, useContext } from 'react';
import api from '../services/api';
import { AuthContext } from '../context/AuthContext';
import { toast } from 'react-toastify';
import QRCode from 'react-qr-code';
import PasswordStrength from '../components/PasswordStrength';

const StudentDashboard = () => {
    const { user, logout } = useContext(AuthContext);
    const [activeTab, setActiveTab] = useState('dashboard');
    const [certificates, setCertificates] = useState([]);
    const [profile, setProfile] = useState(null);
    const [enrollments, setEnrollments] = useState([]);
    const [profileRequests, setProfileRequests] = useState([]);
    const [issues, setIssues] = useState([]);
    const [pendingRequest, setPendingRequest] = useState(null);
    const [loading, setLoading] = useState(true);

    const [contactForm, setContactForm] = useState({ phone: '' });
    const [requestForm, setRequestForm] = useState({
        firstName: '',
        middleName: '',
        lastName: '',
        dob: '',
        identityType: 'nid',
        identityNumber: '',
        fatherName: '',
        motherName: '',
        address: '',
        reason: ''
    });
    const [proofFile, setProofFile] = useState(null);
    const [photoFile, setPhotoFile] = useState(null);
    const [photoUpload, setPhotoUpload] = useState(null);
    const [submittingRequest, setSubmittingRequest] = useState(false);
    const [savingContact, setSavingContact] = useState(false);
    const [uploadingPhoto, setUploadingPhoto] = useState(false);

    const [issueForm, setIssueForm] = useState({ issueType: 'technical', description: '' });
    const [issueAttachments, setIssueAttachments] = useState([]);
    const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [showPasswordRules, setShowPasswordRules] = useState(false);

    const loadAll = async () => {
        setLoading(true);
        try {
            const [certRes, profileRes, enrollRes, reqRes, issueRes] = await Promise.all([
                api.get('/students/me/certificates'),
                api.get('/students/me/profile'),
                api.get('/students/me/enrollments'),
                api.get('/students/me/profile-requests'),
                api.get('/issues/mine')
            ]);
            setCertificates(certRes.data.certificates || []);
            setProfile(profileRes.data.profile || null);
            setPendingRequest(profileRes.data.pendingRequest || null);
            setEnrollments(enrollRes.data || []);
            setProfileRequests(reqRes.data || []);
            setIssues(issueRes.data || []);
            setContactForm({
                phone: profileRes.data.profile?.phone || ''
            });
            setRequestForm((prev) => ({
                ...prev,
                identityType: profileRes.data.profile?.identity_type || 'nid',
                address: profileRes.data.profile?.address || ''
            }));
        } catch (error) {
            toast.error('Failed to load student data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadAll();
    }, []);

    const handleDownload = (identifier) => {
        const url = `${window.location.origin}/verify/${identifier}?download=1`;
        window.open(url, '_blank', 'noopener,noreferrer');
    };

    const handleContactSubmit = async (e) => {
        e.preventDefault();
        setSavingContact(true);
        try {
            await api.patch('/students/me/contact', { phone: contactForm.phone });
            toast.success('Phone number updated');
            setProfile((prev) => (prev ? { ...prev, phone: contactForm.phone } : prev));
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update contact details');
        } finally {
            setSavingContact(false);
        }
    };

    const handlePhotoUpload = async (e) => {
        e.preventDefault();
        if (!photoUpload) {
            toast.error('Please select a photo');
            return;
        }
        const formData = new FormData();
        formData.append('photo', photoUpload);
        setUploadingPhoto(true);
        try {
            const { data } = await api.patch('/students/me/photo', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            toast.success('Photo updated');
            setProfile((prev) => (prev ? { ...prev, photo_url: data.photo_url || prev.photo_url } : prev));
            setPhotoUpload(null);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update photo');
        } finally {
            setUploadingPhoto(false);
        }
    };

    const handleProfileRequestSubmit = async (e) => {
        e.preventDefault();
        if (pendingRequest) {
            toast.error('You already have a pending request.');
            return;
        }
        const reasonText = requestForm.reason.trim();
        if (reasonText.length < 20) {
            toast.error('Reason must be at least 20 characters.');
            return;
        }

        if (requestForm.identityType !== (profile?.identity_type || 'nid') && !requestForm.identityNumber.trim()) {
            toast.error('Identity number is required when changing identity type.');
            return;
        }

        const hasSensitiveInput = [
            requestForm.firstName,
            requestForm.middleName,
            requestForm.lastName,
            requestForm.dob,
            requestForm.identityNumber,
            requestForm.fatherName,
            requestForm.motherName,
            requestForm.address
        ].some((value) => String(value || '').trim().length > 0);

        if (hasSensitiveInput && !proofFile) {
            toast.error('Proof document is required for sensitive changes.');
            return;
        }

        const formData = new FormData();
        let hasChanges = false;

        if (requestForm.firstName.trim()) { formData.append('firstName', requestForm.firstName.trim()); hasChanges = true; }
        if (requestForm.middleName.trim()) { formData.append('middleName', requestForm.middleName.trim()); hasChanges = true; }
        if (requestForm.lastName.trim()) { formData.append('lastName', requestForm.lastName.trim()); hasChanges = true; }
        if (requestForm.dob) { formData.append('dob', requestForm.dob); hasChanges = true; }
        if (requestForm.identityNumber.trim()) { formData.append('identityNumber', requestForm.identityNumber.trim()); hasChanges = true; }
        if (requestForm.identityType) { formData.append('identityType', requestForm.identityType); }
        if (requestForm.fatherName.trim()) { formData.append('fatherName', requestForm.fatherName.trim()); hasChanges = true; }
        if (requestForm.motherName.trim()) { formData.append('motherName', requestForm.motherName.trim()); hasChanges = true; }
        if (requestForm.address.trim()) { formData.append('address', requestForm.address.trim()); hasChanges = true; }
        if (photoFile) { formData.append('photo', photoFile); hasChanges = true; }
        if (proofFile) { formData.append('proofDocument', proofFile); }
        formData.append('reason', reasonText);

        if (!hasChanges) {
            toast.error('No changes to submit.');
            return;
        }

        setSubmittingRequest(true);
        try {
            await api.post('/students/me/profile-request', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            toast.success('Profile update request submitted');
            setRequestForm({
                firstName: '',
                middleName: '',
                lastName: '',
                dob: '',
                identityType: profile?.identity_type || 'nid',
                identityNumber: '',
                fatherName: '',
                motherName: '',
                address: profile?.address || '',
                reason: ''
            });
            setProofFile(null);
            setPhotoFile(null);
            loadAll();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to submit request');
        } finally {
            setSubmittingRequest(false);
        }
    };

    const handleIssueSubmit = async (e) => {
        e.preventDefault();
        if (!issueForm.description.trim()) {
            toast.error('Description required');
            return;
        }
        const formData = new FormData();
        formData.append('issueType', issueForm.issueType);
        formData.append('description', issueForm.description);
        issueAttachments.forEach((file) => formData.append('attachments', file));
        try {
            await api.post('/issues', formData);
            toast.success('Issue submitted');
            setIssueForm({ issueType: 'technical', description: '' });
            setIssueAttachments([]);
            loadAll();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to submit issue');
        }
    };

    const handlePasswordChange = async (e) => {
        e.preventDefault();
        if (passwordForm.newPassword !== passwordForm.confirm) {
            toast.error('Passwords do not match');
            return;
        }
        try {
            await api.post('/auth/change-password', {
                currentPassword: passwordForm.currentPassword,
                newPassword: passwordForm.newPassword
            });
            toast.success('Password updated');
            setPasswordForm({ currentPassword: '', newPassword: '', confirm: '' });
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to change password');
        }
    };

    const stats = {
        enrolledInstitutions: enrollments.length,
        certificates: certificates.length,
        pendingRequests: profileRequests.filter((r) => r.status === 'pending').length
    };

    const changeMatch = passwordForm.confirm.length > 0 && passwordForm.newPassword === passwordForm.confirm;
    const changeMismatch = passwordForm.confirm.length > 0 && passwordForm.newPassword !== passwordForm.confirm;

    return (
        <div className="min-h-screen bg-slate-50">
            <nav className="bg-navy text-white shadow px-6 py-4 flex justify-between items-center">
                <div>
                    <p className="text-xs uppercase tracking-widest text-white/70">Student Portal</p>
                    <h1 className="text-xl font-bold">EduAuth Student</h1>
                </div>
                <div className="flex items-center gap-4 text-sm">
                    <span className="text-white/80">{user?.email}</span>
                    <button onClick={logout} className="btn-danger text-sm">
                        Logout
                    </button>
                </div>
            </nav>

            <div className="max-w-6xl mx-auto p-6">
                <div className="flex gap-3 flex-wrap mb-6">
                    {[
                        ['dashboard', 'Dashboard'],
                        ['profile', 'My Profile'],
                        ['certificates', 'Certificates'],
                        ['request', 'Submit Update Request'],
                        ['applications', 'My Applications'],
                        ['issues', 'Report Issue'],
                        ['password', 'Change Password']
                    ].map(([key, label]) => (
                        <button
                            key={key}
                            onClick={() => setActiveTab(key)}
                            className={`px-4 py-2 rounded-full text-sm font-semibold transition ${activeTab === key ? 'bg-navy text-white' : 'surface-soft text-slate-600'}`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                {loading ? (
                    <div className="surface p-6">Loading...</div>
                ) : (
                    <>
                        {activeTab === 'dashboard' && (
                            <div className="space-y-6">
                                <div className="grid md:grid-cols-3 gap-6">
                                    <div className="surface p-6">
                                        <p className="text-sm text-gray-500">Enrolled Institutions</p>
                                        <p className="text-2xl font-bold">{stats.enrolledInstitutions}</p>
                                    </div>
                                    <div className="surface p-6">
                                        <p className="text-sm text-gray-500">Certificates Received</p>
                                        <p className="text-2xl font-bold">{stats.certificates}</p>
                                    </div>
                                    <div className="surface p-6">
                                        <p className="text-sm text-gray-500">Pending Requests</p>
                                        <p className="text-2xl font-bold">{stats.pendingRequests}</p>
                                    </div>
                                </div>
                                <div className="surface p-6">
                                    <h3 className="text-lg font-bold mb-3">Enrolled Institutions</h3>
                                    {enrollments.length === 0 ? (
                                        <p className="text-sm text-gray-500">No enrollments found.</p>
                                    ) : (
                                        <ul className="space-y-2 text-sm">
                                            {enrollments.map((enroll, idx) => (
                                                <li key={idx} className="border-b pb-2">
                                                    <div className="font-semibold">{enroll.institution_name}</div>
                                                    <div className="text-gray-500">{enroll.institution_type} - {enroll.local_student_id}</div>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            </div>
                        )}

                        {activeTab === 'profile' && profile && (
                            <div className="grid md:grid-cols-2 gap-6">
                                <div className="surface p-6">
                                    <div className="flex items-center gap-4">
                                        {profile.photo_url ? (
                                            <img src={`http://localhost:5000${profile.photo_url}`} alt="Student" className="w-20 h-20 rounded-full object-cover border" />
                                        ) : (
                                            <div className="w-20 h-20 rounded-full bg-gray-100 flex items-center justify-center text-gray-400 text-2xl">
                                                N/A
                                            </div>
                                        )}
                                        <div>
                                            <h3 className="text-lg font-bold text-gray-800">{profile.full_name}</h3>
                                            <p className="text-sm text-gray-500">{profile.email}</p>
                                        </div>
                                    </div>
                                    <div className="mt-4 space-y-2 text-sm text-gray-600">
                                        <p><span className="font-semibold">Date of Birth:</span> {profile.date_of_birth}</p>
                                        <p><span className="font-semibold">Identity Type:</span> {profile.identity_type}</p>
                                        <p className="break-all"><span className="font-semibold">Identity Hash:</span> {profile.identity_hash}</p>
                                        <p className="break-all"><span className="font-semibold">Identity Number:</span> {profile.identity_number || 'Hidden'}</p>
                                        <p><span className="font-semibold">Phone:</span> {profile.phone || 'Not set'}</p>
                                        <p><span className="font-semibold">Address:</span> {profile.address || 'Not set'}</p>
                                    </div>
                                </div>
                                <div className="surface p-6">
                                    <h3 className="text-lg font-bold mb-4">Instant Updates (No Approval)</h3>
                                    <form onSubmit={handleContactSubmit} className="space-y-4">
                                        <div>
                                            <label className="block text-sm text-gray-600 mb-1">Phone</label>
                                            <input
                                                type="text"
                                                className="w-full p-2 border rounded"
                                                value={contactForm.phone}
                                                onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
                                                required
                                            />
                                        </div>
                                        <p className="text-xs text-gray-500">Address changes require admin approval. Submit a profile request.</p>
                                        <button
                                            disabled={savingContact}
                                            className="w-full bg-blue-600 text-white py-2 rounded font-bold hover:bg-blue-700 transition disabled:bg-gray-400"
                                        >
                                            {savingContact ? 'Saving...' : 'Save Phone'}
                                        </button>
                                    </form>
                                    <form onSubmit={handlePhotoUpload} className="mt-6 space-y-3">
                                        <label className="block text-sm text-gray-600">Update Photo</label>
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={(e) => setPhotoUpload(e.target.files[0])}
                                        />
                                        <button
                                            disabled={uploadingPhoto}
                                            className="w-full bg-gray-800 text-white py-2 rounded font-bold hover:bg-gray-900 transition disabled:bg-gray-400"
                                        >
                                            {uploadingPhoto ? 'Uploading...' : 'Upload Photo'}
                                        </button>
                                    </form>
                                </div>
                            </div>
                        )}

                        {activeTab === 'certificates' && (
                            <div>
                                {certificates.length === 0 ? (
                                    <div className="surface p-8 text-center">
                                        <p className="text-muted">No certificates found yet.</p>
                                    </div>
                                ) : (
                                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                                        {certificates.map((cert) => {
                                            const verifyUrl = `${window.location.origin}/verify/${cert.serial}`;
                                            return (
                                                <div key={cert.certificate_hash} className="surface p-6 border-l-4 border-blue-500">
                                                    <div className="flex justify-between items-start mb-2">
                                                        <span className="bg-blue-100 text-blue-800 text-xs font-semibold px-2 py-1 rounded">
                                                            {cert.certificate_type}
                                                        </span>
                                                        <span className={`text-xs px-2 py-1 rounded ${cert.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                                                            {cert.status}
                                                        </span>
                                                    </div>
                                                    <div className="text-sm text-gray-600">Serial: <span className="font-mono">{cert.serial}</span></div>
                                                    <h3 className="text-lg font-bold text-gray-800 mb-1">{cert.credential_name}</h3>
                                                    <p className="text-gray-500 text-sm mb-2">{cert.institution_name}</p>
                                                    <div className="border-t pt-3 text-sm text-gray-600">
                                                        <p className="flex justify-between mb-2">
                                                            <span>Issued:</span>
                                                            <span className="font-medium">{cert.issue_date}</span>
                                                        </p>
                                                        <button
                                                            onClick={() => {
                                                                navigator.clipboard.writeText(cert.serial);
                                                                toast.success('Serial copied');
                                                            }}
                                                            className="w-full bg-gray-100 text-gray-800 py-2 rounded text-sm font-semibold hover:bg-gray-200"
                                                        >
                                                            Copy Serial
                                                        </button>
                                                        <button
                                                            onClick={() => handleDownload(cert.serial || cert.certificate_hash)}
                                                            className="mt-2 w-full bg-blue-600 text-white py-2 rounded text-sm font-bold hover:bg-blue-700"
                                                        >
                                                            Download PDF
                                                        </button>
                                                        <button
                                                            onClick={async () => {
                                                                try {
                                                                    await api.patch('/certificates/sharing', {
                                                                        serial: cert.serial,
                                                                        sharingEnabled: !cert.sharing_enabled
                                                                    });
                                                                    toast.success(`Sharing ${!cert.sharing_enabled ? 'enabled' : 'disabled'}`);
                                                                    setCertificates((prev) =>
                                                                        prev.map((c) => c.serial === cert.serial ? { ...c, sharing_enabled: !c.sharing_enabled } : c)
                                                                    );
                                                                } catch (err) {
                                                                    toast.error(err.response?.data?.message || 'Failed to update sharing');
                                                                }
                                                            }}
                                                            className="mt-2 w-full bg-gray-100 text-gray-800 py-2 rounded text-sm font-semibold hover:bg-gray-200"
                                                        >
                                                            {cert.sharing_enabled ? 'Disable Public Sharing' : 'Enable Public Sharing'}
                                                        </button>
                                                        <div className="mt-3 flex flex-col items-center gap-2">
                                                            <p className="text-xs text-gray-400">Scan to Verify</p>
                                                            <div className="bg-white p-2 rounded border">
                                                                <QRCode value={verifyUrl} size={96} />
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        )}

                        {activeTab === 'request' && (
                            <div className="surface p-6">
                                <h3 className="text-lg font-bold mb-2">Profile Change Request (Admin Approval)</h3>
                                {pendingRequest && (
                                    <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 text-sm p-3 rounded mb-4">
                                        You already have a pending request. Please wait for admin review.
                                    </div>
                                )}
                                <form onSubmit={handleProfileRequestSubmit} className="grid md:grid-cols-2 gap-4">
                                    <fieldset className="contents" disabled={Boolean(pendingRequest)}>
                                        <input className="border p-2 rounded" placeholder="First Name" value={requestForm.firstName} onChange={(e) => setRequestForm({ ...requestForm, firstName: e.target.value })} />
                                    <input className="border p-2 rounded" placeholder="Middle Name" value={requestForm.middleName} onChange={(e) => setRequestForm({ ...requestForm, middleName: e.target.value })} />
                                    <input className="border p-2 rounded" placeholder="Last Name" value={requestForm.lastName} onChange={(e) => setRequestForm({ ...requestForm, lastName: e.target.value })} />
                                    <input type="date" className="border p-2 rounded" value={requestForm.dob} onChange={(e) => setRequestForm({ ...requestForm, dob: e.target.value })} />
                                    <select className="border p-2 rounded" value={requestForm.identityType} onChange={(e) => setRequestForm({ ...requestForm, identityType: e.target.value })}>
                                        <option value="nid">NID</option>
                                        <option value="birth_certificate">Birth Certificate</option>
                                    </select>
                                    <input className="border p-2 rounded" placeholder="Identity Number" value={requestForm.identityNumber} onChange={(e) => setRequestForm({ ...requestForm, identityNumber: e.target.value })} />
                                    <input className="border p-2 rounded" placeholder="Father Name" value={requestForm.fatherName} onChange={(e) => setRequestForm({ ...requestForm, fatherName: e.target.value })} />
                                    <input className="border p-2 rounded" placeholder="Mother Name" value={requestForm.motherName} onChange={(e) => setRequestForm({ ...requestForm, motherName: e.target.value })} />
                                    <textarea className="border p-2 rounded md:col-span-2" placeholder="Address" rows="2" value={requestForm.address} onChange={(e) => setRequestForm({ ...requestForm, address: e.target.value })} />
                                    <div>
                                        <label className="block text-sm text-gray-600 mb-1">New Photo</label>
                                        <input type="file" accept="image/*" onChange={(e) => setPhotoFile(e.target.files[0])} />
                                    </div>
                                    <div>
                                        <label className="block text-sm text-gray-600 mb-1">Proof Document</label>
                                        <input type="file" accept="image/*,.pdf" onChange={(e) => setProofFile(e.target.files[0])} />
                                        <p className="text-xs text-gray-500 mt-1">Required for name, DOB, identity, or address changes.</p>
                                    </div>
                                    <textarea className="border p-2 rounded md:col-span-2" placeholder="Reason (min 20 chars)" rows="3" value={requestForm.reason} onChange={(e) => setRequestForm({ ...requestForm, reason: e.target.value })} />
                                    <button disabled={submittingRequest} className="md:col-span-2 w-full bg-green-600 text-white py-2 rounded font-bold">
                                        {submittingRequest ? 'Submitting...' : 'Submit Request'}
                                    </button>
                                    </fieldset>
                                </form>
                            </div>
                        )}

                        {activeTab === 'applications' && (
                            <div className="surface p-6">
                                <h3 className="text-lg font-bold mb-4">My Profile Requests</h3>
                                {profileRequests.length === 0 ? (
                                    <p className="text-sm text-gray-500">No requests submitted.</p>
                                ) : (
                                    <ul className="space-y-3 text-sm">
                                        {profileRequests.map((r) => (
                                            <li key={r.request_id} className="border-b pb-2">
                                                <div className="font-semibold">{r.status.toUpperCase()}</div>
                                                <div className="text-gray-500">Submitted: {r.created_at}</div>
                                                {r.admin_comment && <div className="text-gray-400">Comment: {r.admin_comment}</div>}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        )}

                        {activeTab === 'issues' && (
                            <div className="surface p-6">
                                <h3 className="text-lg font-bold mb-4">Report Issue</h3>
                                <form onSubmit={handleIssueSubmit} className="space-y-4">
                                    <select className="border p-2 rounded w-full" value={issueForm.issueType} onChange={(e) => setIssueForm({ ...issueForm, issueType: e.target.value })}>
                                        <option value="certificate">Certificate Not Received</option>
                                        <option value="info">Wrong Info</option>
                                        <option value="access">Account Access</option>
                                        <option value="technical">Technical</option>
                                        <option value="other">Other</option>
                                    </select>
                                    <textarea className="border p-2 rounded w-full" rows="4" placeholder="Describe the issue" value={issueForm.description} onChange={(e) => setIssueForm({ ...issueForm, description: e.target.value })} />
                                    <input type="file" accept="image/*,.pdf" multiple onChange={(e) => setIssueAttachments(Array.from(e.target.files || []).slice(0, 3))} />
                                    <button className="w-full bg-blue-600 text-white py-2 rounded font-bold">Submit Issue</button>
                                </form>
                                <div className="mt-6">
                                    <h4 className="font-semibold mb-2">My Tickets</h4>
                                    {issues.length === 0 ? (
                                        <p className="text-sm text-gray-500">No tickets submitted.</p>
                                    ) : (
                                        <ul className="space-y-2 text-sm">
                                            {issues.map((issue) => (
                                                <li key={issue.issue_id} className="border-b pb-2">
                                                    <div className="font-mono">{issue.ticket_number}</div>
                                                    <div className="text-gray-500">{issue.issue_type} - {issue.status}</div>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            </div>
                        )}

                        {activeTab === 'password' && (
                            <div className="surface p-6">
                                <h3 className="text-lg font-bold mb-4">Change Password</h3>
                                <form onSubmit={handlePasswordChange} className="space-y-4">
                                    <div className="relative">
                                        <input
                                            type={showCurrentPassword ? 'text' : 'password'}
                                            className="form-input pr-16"
                                            placeholder="Current Password"
                                            value={passwordForm.currentPassword}
                                            onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                                        />
                                        <button
                                            type="button"
                                            className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-navy"
                                            onClick={() => setShowCurrentPassword((prev) => !prev)}
                                        >
                                            {showCurrentPassword ? 'Hide' : 'Show'}
                                        </button>
                                    </div>
                                    <div
                                        className="relative"
                                        onFocus={() => setShowPasswordRules(true)}
                                        onBlur={(e) => {
                                            if (!e.currentTarget.contains(e.relatedTarget)) {
                                                setShowPasswordRules(false);
                                            }
                                        }}
                                    >
                                        <input
                                            type={showNewPassword ? 'text' : 'password'}
                                            className="form-input pr-16"
                                            placeholder="New Password"
                                            value={passwordForm.newPassword}
                                            onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                                        />
                                        <button
                                            type="button"
                                            className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-navy"
                                            onClick={() => setShowNewPassword((prev) => !prev)}
                                        >
                                            {showNewPassword ? 'Hide' : 'Show'}
                                        </button>
                                        {showPasswordRules && (
                                            <div className="absolute left-0 top-full mt-2 z-20">
                                                <PasswordStrength password={passwordForm.newPassword} variant="popover" />
                                            </div>
                                        )}
                                    </div>
                                    <div className="relative">
                                        <input
                                            type={showConfirmPassword ? 'text' : 'password'}
                                            className="form-input pr-16"
                                            placeholder="Confirm New Password"
                                            value={passwordForm.confirm}
                                            onChange={(e) => setPasswordForm({ ...passwordForm, confirm: e.target.value })}
                                        />
                                        <button
                                            type="button"
                                            className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-semibold text-navy"
                                            onClick={() => setShowConfirmPassword((prev) => !prev)}
                                        >
                                            {showConfirmPassword ? 'Hide' : 'Show'}
                                        </button>
                                        {changeMatch && <p className="text-xs text-green-600 mt-2">Match</p>}
                                        {changeMismatch && <p className="text-xs text-red-600 mt-2">No match</p>}
                                    </div>
                                    <button className="btn-primary w-full">Update Password</button>
                                </form>
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

export default StudentDashboard;
