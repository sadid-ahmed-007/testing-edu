import { useEffect, useState } from 'react';
import api from '../services/api';
import { toast } from 'react-toastify';
import InstitutionNavbar from '../components/InstitutionNavbar';

const InstitutionIssues = () => {
    const [issues, setIssues] = useState([]);
    const [loading, setLoading] = useState(false);
    const [form, setForm] = useState({ issueType: 'technical', description: '' });
    const [attachments, setAttachments] = useState([]);

    const loadIssues = async () => {
        setLoading(true);
        try {
            const { data } = await api.get('/issues/mine');
            setIssues(data);
        } catch (error) {
            toast.error('Failed to load issues');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadIssues();
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!form.description) {
            toast.error('Description is required');
            return;
        }
        const data = new FormData();
        data.append('issueType', form.issueType);
        data.append('description', form.description);
        attachments.forEach((file) => data.append('attachments', file));
        try {
            await api.post('/issues', data);
            toast.success('Issue submitted');
            setForm({ issueType: 'technical', description: '' });
            setAttachments([]);
            loadIssues();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to submit issue');
        }
    };

    return (
        <div className="min-h-screen bg-slate-50">
            <InstitutionNavbar />
            <div className="max-w-5xl mx-auto py-10 px-6">
                <h1 className="text-2xl font-bold text-navy mb-6">Issue Reports</h1>

                <div className="surface p-6 mb-8">
                    <h2 className="text-lg font-bold text-navy mb-4">Report an Issue</h2>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label className="form-label">Issue Type</label>
                            <select
                                className="form-select mt-2 bg-white"
                                value={form.issueType}
                                onChange={(e) => setForm({ ...form, issueType: e.target.value })}
                            >
                                <option value="certificate">Certificate</option>
                                <option value="info">Wrong Info</option>
                                <option value="access">Account Access</option>
                                <option value="technical">Technical</option>
                                <option value="other">Other</option>
                            </select>
                        </div>
                        <div>
                            <label className="form-label">Description</label>
                            <textarea
                                className="form-textarea mt-2"
                                rows="4"
                                value={form.description}
                                onChange={(e) => setForm({ ...form, description: e.target.value })}
                                required
                            />
                        </div>
                        <div>
                            <label className="form-label">Attachments (max 3)</label>
                            <input
                                type="file"
                                accept="image/*,.pdf"
                                multiple
                                onChange={(e) => setAttachments(Array.from(e.target.files || []).slice(0, 3))}
                                className="mt-2"
                            />
                        </div>
                        <button className="btn-primary w-full">Submit Issue</button>
                    </form>
                </div>

                <div className="surface p-6">
                    <h2 className="text-lg font-bold text-navy mb-4">My Tickets</h2>
                    {loading ? (
                        <p className="text-muted">Loading...</p>
                    ) : issues.length === 0 ? (
                        <p className="text-sm text-muted">No tickets submitted.</p>
                    ) : (
                        <ul className="space-y-3 text-sm">
                            {issues.map((issue) => (
                                <li key={issue.issue_id} className="border-b border-slate-100 pb-2">
                                    <div className="font-semibold text-slate-800">{issue.ticket_number} - {issue.issue_type}</div>
                                    <div className="text-muted">{issue.status}</div>
                                    <div className="text-xs text-muted">{issue.created_at}</div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </div>
        </div>
    );
};

export default InstitutionIssues;
