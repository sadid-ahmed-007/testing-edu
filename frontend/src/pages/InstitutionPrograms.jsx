import { useEffect, useState, useContext } from 'react';
import api from '../services/api';
import { toast } from 'react-toastify';
import InstitutionNavbar from '../components/InstitutionNavbar';
import { AuthContext } from '../context/AuthContext';

const InstitutionPrograms = () => {
    const { user } = useContext(AuthContext);
    const [programs, setPrograms] = useState([]);
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(false);
    const [form, setForm] = useState({ programName: '', programType: 'degree', description: '' });
    const [doc, setDoc] = useState(null);

    const loadData = async () => {
        setLoading(true);
        try {
            const [programRes, reqRes] = await Promise.all([
                api.get('/programs/mine'),
                api.get('/programs/requests/mine')
            ]);
            setPrograms(programRes.data || []);
            setRequests(reqRes.data || []);
        } catch (error) {
            toast.error('Failed to load programs');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.programName) {
            toast.error('Program name is required');
            return;
        }
        try {
            const data = new FormData();
            data.append('programName', form.programName);
            data.append('programType', form.programType);
            if (form.description) data.append('description', form.description);
            if (doc) data.append('supportingDocument', doc);

            await api.post('/programs/request', data);
            toast.success('Program request submitted');
            setForm({ programName: '', programType: 'degree', description: '' });
            setDoc(null);
            loadData();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to submit program request');
        }
    };

    const isProgramEligible = ['UNIVERSITY', 'TRAINING_CENTRE'].includes(user?.institution_type);

    return (
        <div className="min-h-screen bg-slate-50">
            <InstitutionNavbar />
            <div className="max-w-6xl mx-auto py-10 px-6">
                <h1 className="text-2xl font-bold text-navy mb-6">Programs and Approvals</h1>

                {!isProgramEligible && (
                    <div className="surface-soft p-4 text-sm text-muted mb-6">
                        Program approval requests are only required for universities and training centres.
                    </div>
                )}

                {isProgramEligible && (
                    <div className="surface p-6 mb-8">
                        <h2 className="text-lg font-bold text-navy mb-4">Request Program Approval</h2>
                        <form onSubmit={handleSubmit} className="grid md:grid-cols-2 gap-4">
                            <div>
                                <label className="form-label">Program Name</label>
                                <input
                                    type="text"
                                    className="form-input mt-2"
                                    value={form.programName}
                                    onChange={(e) => setForm({ ...form, programName: e.target.value })}
                                    required
                                />
                            </div>
                            <div>
                                <label className="form-label">Program Type</label>
                                <select
                                    className="form-select mt-2 bg-white"
                                    value={form.programType}
                                    onChange={(e) => setForm({ ...form, programType: e.target.value })}
                                >
                                    <option value="degree">Degree</option>
                                    <option value="training">Training</option>
                                    <option value="skill">Skill</option>
                                </select>
                            </div>
                            <div className="md:col-span-2">
                                <label className="form-label">Description</label>
                                <textarea
                                    className="form-textarea mt-2"
                                    rows="3"
                                    value={form.description}
                                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                                />
                            </div>
                            <div className="md:col-span-2">
                                <label className="form-label">Supporting Document (PDF/Image)</label>
                                <input
                                    type="file"
                                    accept="image/*,.pdf"
                                    onChange={(e) => setDoc(e.target.files[0])}
                                    className="mt-2"
                                />
                            </div>
                            <div className="md:col-span-2">
                                <button className="btn-primary w-full">Submit Request</button>
                            </div>
                        </form>
                    </div>
                )}

                <div className="grid md:grid-cols-2 gap-6">
                    <div className="surface p-6">
                        <h3 className="text-lg font-bold text-navy mb-3">Approved Programs</h3>
                        {loading ? (
                            <p className="text-muted">Loading...</p>
                        ) : programs.length === 0 ? (
                            <p className="text-sm text-muted">No approved programs yet.</p>
                        ) : (
                            <ul className="space-y-2 text-sm">
                                {programs.map((p) => (
                                    <li key={p.program_id} className="border-b border-slate-100 pb-2">
                                        <div className="font-semibold text-slate-800">{p.program_name}</div>
                                        <div className="text-muted">{p.program_type}</div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    <div className="surface p-6">
                        <h3 className="text-lg font-bold text-navy mb-3">My Program Requests</h3>
                        {loading ? (
                            <p className="text-muted">Loading...</p>
                        ) : requests.length === 0 ? (
                            <p className="text-sm text-muted">No requests submitted.</p>
                        ) : (
                            <ul className="space-y-2 text-sm">
                                {requests.map((r) => (
                                    <li key={r.request_id} className="border-b border-slate-100 pb-2">
                                        <div className="font-semibold text-slate-800">{r.program_name}</div>
                                        <div className="text-muted">{r.program_type} - {r.status}</div>
                                        {r.reviewer_comment && (
                                            <div className="text-xs text-muted">Comment: {r.reviewer_comment}</div>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default InstitutionPrograms;
