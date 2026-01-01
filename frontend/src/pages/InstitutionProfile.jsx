import { useEffect, useState } from 'react';
import InstitutionNavbar from '../components/InstitutionNavbar';
import api from '../services/api';
import { toast } from 'react-toastify';

const InstitutionProfile = () => {
    const [profile, setProfile] = useState(null);
    const [authorityName, setAuthorityName] = useState('');
    const [signatureFile, setSignatureFile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    const loadProfile = async () => {
        setLoading(true);
        try {
            const { data } = await api.get('/institution/profile');
            setProfile(data);
            setAuthorityName(data.authority_name || '');
        } catch (error) {
            toast.error('Failed to load institution profile');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadProfile();
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!authorityName.trim()) {
            toast.error('Authority name is required');
            return;
        }
        if (!signatureFile && !profile?.authority_signature_path) {
            toast.error('Authority signature is required');
            return;
        }
        const formData = new FormData();
        formData.append('authorityName', authorityName.trim());
        if (signatureFile) {
            formData.append('authoritySignature', signatureFile);
        }
        setSaving(true);
        try {
            const { data } = await api.patch('/institution/authority', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });
            toast.success(data.message || 'Authority updated');
            setProfile((prev) => ({
                ...prev,
                authority_name: data.authority_name,
                authority_title: data.authority_title,
                authority_signature_path: data.authority_signature_path
            }));
            setSignatureFile(null);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to update authority info');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50">
            <InstitutionNavbar />
            <div className="max-w-5xl mx-auto py-10 px-6">
                <div className="surface p-6 mb-6">
                    <h1 className="text-2xl font-bold text-navy">Institution Profile</h1>
                    <p className="text-sm text-muted mt-1">Update authority name and signature after login.</p>
                </div>

                {loading ? (
                    <div className="surface p-6 text-muted">Loading profile...</div>
                ) : (
                    <div className="grid md:grid-cols-2 gap-6">
                        <div className="surface p-6">
                            <h2 className="text-lg font-bold text-navy mb-4">Institution Details</h2>
                            <div className="space-y-2 text-sm text-muted">
                                <p><span className="font-semibold text-slate-800">Name:</span> {profile?.institution_name}</p>
                                <p><span className="font-semibold text-slate-800">Type:</span> {profile?.institution_type}</p>
                                <p><span className="font-semibold text-slate-800">Board:</span> {profile?.board || 'N/A'}</p>
                                <p><span className="font-semibold text-slate-800">EIIN:</span> {profile?.eiin || 'N/A'}</p>
                                <p><span className="font-semibold text-slate-800">Registration:</span> {profile?.registration_number || 'N/A'}</p>
                                <p><span className="font-semibold text-slate-800">Status:</span> {profile?.status}</p>
                            </div>
                        </div>

                        <div className="surface p-6">
                            <h2 className="text-lg font-bold text-navy mb-4">Authority Information</h2>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <div>
                                    <label className="form-label">Authority Name</label>
                                    <input
                                        type="text"
                                        className="form-input mt-2"
                                        value={authorityName}
                                        onChange={(e) => setAuthorityName(e.target.value)}
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="form-label">Authority Signature (PNG/JPG max 1MB)</label>
                                    <input
                                        type="file"
                                        accept="image/*"
                                        className="mt-2"
                                        onChange={(e) => setSignatureFile(e.target.files[0])}
                                    />
                                    {profile?.authority_signature_path && (
                                        <div className="mt-3">
                                            <p className="text-xs text-muted">Current signature:</p>
                                            <img
                                                src={`http://localhost:5000${profile.authority_signature_path}`}
                                                alt="Authority signature"
                                                className="mt-2 max-h-28 border rounded"
                                            />
                                        </div>
                                    )}
                                </div>
                                <button
                                    disabled={saving}
                                    className={`btn-primary w-full ${saving ? 'opacity-70 cursor-not-allowed' : ''}`}
                                >
                                    {saving ? 'Saving...' : 'Save Authority Info'}
                                </button>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default InstitutionProfile;
