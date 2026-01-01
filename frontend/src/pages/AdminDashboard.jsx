import { useEffect, useState, useContext } from 'react';
import api from '../services/api';
import { AuthContext } from '../context/AuthContext';
import { toast } from 'react-toastify';

const AdminDashboard = () => {
    const { logout } = useContext(AuthContext);
    const [activeTab, setActiveTab] = useState('students');
    const [data, setData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [reviewNotes, setReviewNotes] = useState({});
    const [rejectReasons, setRejectReasons] = useState({});
    const [permissionReasons, setPermissionReasons] = useState({});
    const [programNotes, setProgramNotes] = useState({});
    const [issueStatus, setIssueStatus] = useState({});

    const tabs = [
        { key: 'students', label: 'Pending Students', desc: 'Review student registrations and identity documents.' },
        { key: 'institutions', label: 'Pending Institutions', desc: 'Approve verified institutions and authority records.' },
        { key: 'manage', label: 'Manage Access', desc: 'Control certificate issuing permissions for institutions.' },
        { key: 'profiles', label: 'Profile Requests', desc: 'Review sensitive profile change requests.' },
        { key: 'programs', label: 'Program Requests', desc: 'Approve new academic programs for institutions.' },
        { key: 'issues', label: 'Issue Reports', desc: 'Respond to user tickets and system incidents.' }
    ];

    const activeMeta = tabs.find((tab) => tab.key === activeTab);

    const fetchData = async () => {
        setLoading(true);
        try {
            let response;
            if (activeTab === 'students') {
                response = await api.get('/admin/pending?type=student');
            } else if (activeTab === 'institutions') {
                response = await api.get('/admin/pending?type=institution');
            } else if (activeTab === 'manage') {
                response = await api.get('/admin/institutions');
            } else if (activeTab === 'profiles') {
                response = await api.get('/admin/profile-requests');
            } else if (activeTab === 'programs') {
                response = await api.get('/programs/requests');
            } else if (activeTab === 'issues') {
                response = await api.get('/issues');
            }
            setData(response?.data || []);
            if (activeTab === 'issues') {
                const next = {};
                (response?.data || []).forEach((item) => {
                    next[item.issue_id] = item.status;
                });
                setIssueStatus(next);
            }
        } catch (error) {
            console.error(error);
            toast.error('Failed to load data');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [activeTab]);

    const handleApprove = async (userId) => {
        try {
            await api.put(`/admin/approve/${userId}`);
            toast.success('Approved successfully');
            fetchData();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Approval failed');
        }
    };

    const handleReject = async (userId) => {
        try {
            await api.put(`/admin/reject/${userId}`, { reason: rejectReasons[userId] || '' });
            toast.success('Rejected successfully');
            setRejectReasons((prev) => ({ ...prev, [userId]: '' }));
            fetchData();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Rejection failed');
        }
    };
    const handleTogglePermission = async (userId, currentStatus) => {
        try {
            await api.put(`/admin/permission/${userId}`, {
                canIssue: !currentStatus,
                reason: permissionReasons[userId] || ''
            });
            toast.success(`Access ${!currentStatus ? 'granted' : 'revoked'}`);
            setPermissionReasons((prev) => ({ ...prev, [userId]: '' }));
            fetchData();
        } catch (error) {
            toast.error('Update failed');
        }
    };

    const handleProfileDecision = async (requestId, action) => {
        try {
            await api.post(`/admin/profile-requests/${requestId}/decision`, {
                action,
                comment: reviewNotes[requestId] || ''
            });
            toast.success(`Request ${action === 'approve' ? 'approved' : 'rejected'}`);
            setReviewNotes((prev) => ({ ...prev, [requestId]: '' }));
            fetchData();
        } catch (error) {
            toast.error('Failed to update request');
        }
    };

    const handleProgramDecision = async (requestId, action) => {
        try {
            await api.post(`/programs/requests/${requestId}/decision`, {
                action,
                comment: programNotes[requestId] || ''
            });
            toast.success(`Program ${action === 'approve' ? 'approved' : 'rejected'}`);
            setProgramNotes((prev) => ({ ...prev, [requestId]: '' }));
            fetchData();
        } catch (error) {
            toast.error('Failed to update program request');
        }
    };

    const handleIssueStatus = async (issueId) => {
        try {
            await api.patch(`/issues/${issueId}/status`, { status: issueStatus[issueId] });
            toast.success('Issue updated');
            fetchData();
        } catch (error) {
            toast.error('Failed to update issue');
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col">
            <nav className="bg-navy text-white px-8 py-4 flex justify-between items-center shadow-lg">
                <div>
                    <p className="text-xs uppercase tracking-widest text-white/70">Admin Console</p>
                    <h1 className="text-xl font-bold">EduAuth Registry</h1>
                </div>
                <button onClick={logout} className="btn-danger text-sm">
                    Logout
                </button>
            </nav>

            <div className="flex-grow max-w-6xl mx-auto px-6 py-8 grid lg:grid-cols-[230px_1fr] gap-8">
                <aside className="surface p-4 h-fit">
                    <p className="text-xs uppercase tracking-wide text-muted">Navigation</p>
                    <div className="mt-4 space-y-2">
                        {tabs.map((tab) => (
                            <button
                                key={tab.key}
                                onClick={() => setActiveTab(tab.key)}
                                className={`w-full text-left px-3 py-2 rounded-lg text-sm font-semibold transition ${
                                    activeTab === tab.key ? 'bg-navy text-white' : 'surface-soft text-slate-600'
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </aside>

                <section className="space-y-6">
                    <div className="surface p-6 flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h2 className="text-2xl font-bold text-navy">{activeMeta?.label}</h2>
                            <p className="text-sm text-muted mt-1">{activeMeta?.desc}</p>
                        </div>
                        <div className="text-right">
                            <p className="text-xs uppercase text-muted">Total</p>
                            <p className="text-3xl font-bold text-navy">{loading ? '--' : data.length}</p>
                        </div>
                    </div>

                    {loading ? (
                        <div className="surface p-6 text-muted">Loading data...</div>
                    ) : data.length === 0 ? (
                        <div className="surface p-8 text-center text-muted italic">
                            No records found in this section.
                        </div>
                    ) : activeTab === 'profiles' ? (
                        <div className="space-y-6">
                            {data.map((request) => (
                                <div key={request.request_id} className="surface p-6">
                                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 mb-4">
                                        <div>
                                            <p className="font-bold text-slate-800">{request.email}</p>
                                            <p className="text-xs text-muted">Requested: {request.created_at}</p>
                                        </div>
                                        <span className="badge badge-warning">Pending Review</span>
                                    </div>

                                    <div className="grid md:grid-cols-2 gap-6">
                                        <div className="surface-soft p-4">
                                            <h4 className="text-sm font-bold text-slate-700 mb-3">Before</h4>
                                            <p className="text-xs text-muted mb-1">Name: {request.current_first_name} {request.current_last_name}</p>
                                            <p className="text-xs text-muted mb-1">DOB: {request.current_date_of_birth}</p>
                                            <p className="text-xs text-muted mb-1">Identity: {request.current_identity_type}</p>
                                            <p className="text-xs text-muted mb-1">Identity Number: {request.current_identity_number || 'Hidden'}</p>
                                            <p className="text-xs text-muted mb-1 break-all">Hash: {request.current_identity_hash}</p>
                                            <p className="text-xs text-muted mb-1">Phone: {request.current_phone || 'Not set'}</p>
                                            <p className="text-xs text-muted">Address: {request.current_address || 'Not set'}</p>
                                            {request.current_photo_path && (
                                                <img
                                                    src={`http://localhost:5000${request.current_photo_path}`}
                                                    alt="Current"
                                                    className="mt-2 max-h-28 border rounded"
                                                />
                                            )}
                                        </div>
                                        <div className="surface-soft p-4">
                                            <h4 className="text-sm font-bold text-slate-700 mb-3">After</h4>
                                            <p className="text-xs text-muted mb-1">
                                                Name: {request.requested_first_name || request.current_first_name} {request.requested_last_name || request.current_last_name}
                                            </p>
                                            <p className="text-xs text-muted mb-1">DOB: {request.requested_date_of_birth || request.current_date_of_birth}</p>
                                            <p className="text-xs text-muted mb-1">Identity: {request.requested_identity_type || request.current_identity_type}</p>
                                            <p className="text-xs text-muted mb-1">Identity Number: {request.requested_identity_number || request.current_identity_number || 'Hidden'}</p>
                                            <p className="text-xs text-muted mb-1 break-all">Hash: {request.requested_identity_hash || request.current_identity_hash}</p>
                                            <p className="text-xs text-muted">Address: {request.requested_address || request.current_address}</p>
                                            {request.requested_photo_path && (
                                                <img
                                                    src={`http://localhost:5000${request.requested_photo_path}`}
                                                    alt="Requested"
                                                    className="mt-2 max-h-28 border rounded"
                                                />
                                            )}
                                        </div>
                                    </div>

                                    <div className="mt-4">
                                        <p className="text-xs text-muted mb-2">Reason</p>
                                        <p className="text-sm text-slate-700 mb-3">{request.reason || 'No reason provided.'}</p>
                                        <p className="text-xs text-muted mb-2">Proof Document</p>
                                        {request.proof_document_path ? (
                                            request.proof_document_path.toLowerCase().endsWith('.pdf') ? (
                                                <a
                                                    href={`http://localhost:5000${request.proof_document_path}`}
                                                    className="text-navy text-sm underline"
                                                    target="_blank"
                                                    rel="noreferrer"
                                                >
                                                    View proof document (PDF)
                                                </a>
                                            ) : (
                                                <img
                                                    src={`http://localhost:5000${request.proof_document_path}`}
                                                    alt="Proof"
                                                    className="max-h-48 border rounded"
                                                />
                                            )
                                        ) : (
                                            <p className="text-xs text-muted">No proof document provided.</p>
                                        )}
                                    </div>

                                    <div className="mt-4 space-y-2">
                                        <label className="form-label">Admin Comment</label>
                                        <textarea
                                            className="form-textarea mt-2"
                                            rows="2"
                                            value={reviewNotes[request.request_id] || ''}
                                            onChange={(e) => setReviewNotes((prev) => ({ ...prev, [request.request_id]: e.target.value }))}
                                        />
                                        <div className="flex gap-3">
                                            <button
                                                onClick={() => handleProfileDecision(request.request_id, 'approve')}
                                                className="btn-primary text-sm"
                                            >
                                                Approve
                                            </button>
                                            <button
                                                onClick={() => handleProfileDecision(request.request_id, 'reject')}
                                                className="btn-danger text-sm"
                                            >
                                                Reject
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : activeTab === 'programs' ? (
                        <div className="space-y-6">
                            {data.map((req) => (
                                <div key={req.request_id} className="surface p-6">
                                    <div className="flex justify-between items-start gap-4">
                                        <div>
                                            <p className="font-bold text-slate-800">{req.program_name}</p>
                                            <p className="text-xs text-muted">{req.program_type}</p>
                                            <p className="text-xs text-muted">Institution: {req.institution_name}</p>
                                        </div>
                                        <span className="badge badge-warning">Pending</span>
                                    </div>
                                    <p className="text-sm text-muted mt-2">{req.description || 'No description'}</p>
                                    {req.supporting_document_path && (
                                        <a
                                            href={`http://localhost:5000${req.supporting_document_path}`}
                                            className="text-navy text-sm underline mt-2 inline-block"
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            View Supporting Document
                                        </a>
                                    )}
                                    <div className="mt-4">
                                        <label className="form-label">Admin Comment</label>
                                        <textarea
                                            className="form-textarea mt-2"
                                            rows="2"
                                            value={programNotes[req.request_id] || ''}
                                            onChange={(e) => setProgramNotes((prev) => ({ ...prev, [req.request_id]: e.target.value }))}
                                        />
                                    </div>
                                    <div className="mt-3 flex gap-3">
                                        <button
                                            onClick={() => handleProgramDecision(req.request_id, 'approve')}
                                            className="btn-primary text-sm"
                                        >
                                            Approve
                                        </button>
                                        <button
                                            onClick={() => handleProgramDecision(req.request_id, 'reject')}
                                            className="btn-danger text-sm"
                                        >
                                            Reject
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : activeTab === 'issues' ? (
                        <div className="surface overflow-hidden">
                            <table className="w-full text-left">
                                <thead className="bg-slate-100 text-slate-500 text-xs uppercase">
                                    <tr>
                                        <th className="p-4">Ticket</th>
                                        <th className="p-4">Type</th>
                                        <th className="p-4">Status</th>
                                        <th className="p-4 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {data.map((item) => (
                                        <tr key={item.issue_id}>
                                            <td className="p-4 font-mono text-sm">{item.ticket_number}</td>
                                            <td className="p-4">{item.issue_type}</td>
                                            <td className="p-4">
                                                <select
                                                    className="form-select bg-white text-sm"
                                                    value={issueStatus[item.issue_id] || item.status}
                                                    onChange={(e) => setIssueStatus((prev) => ({ ...prev, [item.issue_id]: e.target.value }))}
                                                >
                                                    <option value="new">NEW</option>
                                                    <option value="in_progress">IN_PROGRESS</option>
                                                    <option value="resolved">RESOLVED</option>
                                                    <option value="closed">CLOSED</option>
                                                </select>
                                            </td>
                                            <td className="p-4 text-right">
                                                <button
                                                    onClick={() => handleIssueStatus(item.issue_id)}
                                                    className="btn-primary text-sm"
                                                >
                                                    Update
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div className="surface overflow-hidden">
                            <table className="w-full text-left">
                                <thead className="bg-slate-100 text-slate-500 text-xs uppercase">
                                    <tr>
                                        {activeTab === 'students' && (
                                            <>
                                                <th className="p-4">Photo</th>
                                                <th className="p-4">Name / Hash</th>
                                                <th className="p-4">Email</th>
                                                <th className="p-4 text-right">Action</th>
                                            </>
                                        )}
                                        {activeTab === 'institutions' && (
                                            <>
                                                <th className="p-4">Institution</th>
                                                <th className="p-4">Type</th>
                                                <th className="p-4">Reg/EIIN</th>
                                                <th className="p-4">Signature</th>
                                                <th className="p-4 text-right">Action</th>
                                            </>
                                        )}
                                        {activeTab === 'manage' && (
                                            <>
                                                <th className="p-4">Institution</th>
                                                <th className="p-4">Type</th>
                                                <th className="p-4">Issuing</th>
                                                <th className="p-4 text-right">Control</th>
                                            </>
                                        )}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {data.map((item) => (
                                        <tr key={item.user_id} className="hover:bg-slate-50">
                                            {activeTab === 'students' && (
                                                <>
                                                    <td className="p-4">
                                                        {item.photo_path ? (
                                                            <img src={`http://localhost:5000${item.photo_path}`} alt="Student" className="w-10 h-10 rounded-full object-cover border" />
                                                        ) : (
                                                            <span className="text-muted text-xs">N/A</span>
                                                        )}
                                                    </td>
                                                    <td className="p-4">
                                                        <p className="font-bold text-slate-800">{item.full_name}</p>
                                                        <p className="text-xs text-muted font-mono break-all">Hash: {item.identity_hash}</p>
                                                        {item.identity_document_path && (
                                                            <a
                                                                href={`http://localhost:5000${item.identity_document_path}`}
                                                                className="text-xs text-navy underline"
                                                                target="_blank"
                                                                rel="noreferrer"
                                                            >
                                                                View ID Document
                                                            </a>
                                                        )}
                                                    </td>
                                                    <td className="p-4 text-slate-600">{item.email}</td>
                                                    <td className="p-4 text-right space-y-2">
                                                        <button onClick={() => handleApprove(item.user_id)} className="btn-primary text-sm">
                                                            Approve
                                                        </button>
                                                        <div>
                                                            <input
                                                                className="form-input text-xs w-40"
                                                                placeholder="Rejection reason"
                                                                value={rejectReasons[item.user_id] || ''}
                                                                onChange={(e) => setRejectReasons((prev) => ({ ...prev, [item.user_id]: e.target.value }))}
                                                            />
                                                            <button
                                                                onClick={() => handleReject(item.user_id)}
                                                                className="ml-2 text-xs text-red-600 underline"
                                                            >
                                                                Reject
                                                            </button>
                                                        </div>
                                                    </td>
                                                </>
                                            )}
                                            {activeTab === 'institutions' && (
                                                <>
                                                    <td className="p-4 font-medium">{item.institution_name}</td>
                                                    <td className="p-4 capitalize text-muted">{item.institution_type}</td>
                                                    <td className="p-4 font-mono text-sm">{item.registration_number || item.eiin}</td>
                                                    <td className="p-4">
                                                        {item.authority_signature_path ? (
                                                            <a
                                                                href={`http://localhost:5000${item.authority_signature_path}`}
                                                                className="text-xs text-navy underline"
                                                                target="_blank"
                                                                rel="noreferrer"
                                                            >
                                                                View Signature
                                                            </a>
                                                        ) : (
                                                            <span className="text-xs text-muted">Not provided</span>
                                                        )}
                                                    </td>
                                                    <td className="p-4 text-right space-y-2">
                                                        <button onClick={() => handleApprove(item.user_id)} className="btn-primary text-sm">
                                                            Approve
                                                        </button>
                                                        <div>
                                                            <input
                                                                className="form-input text-xs w-40"
                                                                placeholder="Rejection reason"
                                                                value={rejectReasons[item.user_id] || ''}
                                                                onChange={(e) => setRejectReasons((prev) => ({ ...prev, [item.user_id]: e.target.value }))}
                                                            />
                                                            <button
                                                                onClick={() => handleReject(item.user_id)}
                                                                className="ml-2 text-xs text-red-600 underline"
                                                            >
                                                                Reject
                                                            </button>
                                                        </div>
                                                    </td>
                                                </>
                                            )}
                                            {activeTab === 'manage' && (
                                                <>
                                                    <td className="p-4 font-medium">{item.institution_name}</td>
                                                    <td className="p-4 capitalize text-muted">{item.institution_type}</td>
                                                    <td className="p-4">
                                                        <span className={`badge ${item.can_issue ? 'badge-success' : 'badge-warning'}`}>
                                                            {item.can_issue ? 'Allowed' : 'Blocked'}
                                                        </span>
                                                    </td>
                                                    <td className="p-4 text-right">
                                                        <input
                                                            className="form-input text-xs w-48 mr-2"
                                                            placeholder="Reason (optional)"
                                                            value={permissionReasons[item.user_id] || ''}
                                                            onChange={(e) => setPermissionReasons((prev) => ({ ...prev, [item.user_id]: e.target.value }))}
                                                        />
                                                        <button
                                                            onClick={() => handleTogglePermission(item.user_id, item.can_issue)}
                                                            className={`text-sm font-bold rounded px-4 py-2 ${
                                                                item.can_issue ? 'border border-red-200 text-red-600 hover:bg-red-50' : 'btn-primary'
                                                            }`}
                                                        >
                                                            {item.can_issue ? 'Stop Access' : 'Enable Access'}
                                                        </button>
                                                    </td>
                                                </>
                                            )}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </div>
        </div>
    );
};

export default AdminDashboard;
