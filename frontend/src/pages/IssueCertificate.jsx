import { useEffect, useState, useContext } from 'react';
import api from '../services/api';
import { toast } from 'react-toastify';
import InstitutionNavbar from '../components/InstitutionNavbar';
import { AuthContext } from '../context/AuthContext';

const boardOptions = ['COMILLA', 'DHAKA', 'DINAJPUR', 'JESSORE', 'MYMENSINGH', 'RAJSHAHI', 'SYLHET', 'MADRASAH', 'TECHNICAL'];

const typeOptionsByInstitution = {
    HIGH_SCHOOL: ['JSC', 'SSC', 'VOCATIONAL'],
    COLLEGE: ['HSC', 'VOCATIONAL', 'BM'],
    MADRASAH: ['JDC', 'DAKHIL', 'ALIM', 'VOCATIONAL'],
    TECHNICAL: ['DIPLOMA'],
    UNIVERSITY: ['BSC', 'MSC', 'BBA', 'MBA', 'PHD'],
    TRAINING_CENTRE: ['COMPLETION']
};

const IssueCertificate = () => {
    const { user } = useContext(AuthContext);
    const [programs, setPrograms] = useState([]);
    const institutionType = user?.institution_type || 'UNIVERSITY';
    const [formData, setFormData] = useState({
        localStudentId: '',
        credentialName: '',
        certificateType: (typeOptionsByInstitution[institutionType] || ['CERTIFICATE'])[0],
        issueDate: '',
        programId: '',
        fieldOfStudy: '',
        gradeGpa: '',
        metadata: {}
    });

    useEffect(() => {
        const loadPrograms = async () => {
            try {
                const { data } = await api.get('/programs/mine');
                setPrograms(data || []);
            } catch (_) {
                setPrograms([]);
            }
        };
        loadPrograms();
    }, []);

    const handleMetaChange = (field, value) => {
        setFormData((prev) => ({
            ...prev,
            metadata: { ...prev.metadata, [field]: value }
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.localStudentId || !formData.credentialName || !formData.issueDate) {
            toast.error('Local student ID, credential name and issue date are required');
            return;
        }
        if (['UNIVERSITY', 'TRAINING_CENTRE'].includes(institutionType) && !formData.programId) {
            toast.error('Please select an approved program');
            return;
        }
        const payload = {
            localStudentId: formData.localStudentId,
            credentialName: formData.credentialName,
            type: formData.certificateType,
            issueDate: formData.issueDate,
            programId: formData.programId || null,
            fieldOfStudy: formData.fieldOfStudy || null,
            gradeGpa: formData.gradeGpa || null,
            metadata: {
                ...formData.metadata
            }
        };
        try {
            const { data } = await api.post('/certificates/issue', payload);
            toast.success(`Issued. Serial: ${data.serial} | Hash: ${data.certificateHash.substring(0, 8)}...`);
            setFormData({
                localStudentId: '',
                credentialName: '',
                certificateType: (typeOptionsByInstitution[institutionType] || ['CERTIFICATE'])[0],
                issueDate: '',
                programId: '',
                fieldOfStudy: '',
                gradeGpa: '',
                metadata: {}
            });
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to issue certificate');
        }
    };

    const typeOptions = typeOptionsByInstitution[institutionType] || ['CERTIFICATE'];

    return (
        <div className="min-h-screen bg-slate-50 pb-12">
            <InstitutionNavbar />

            <div className="max-w-5xl mx-auto mt-10 px-6">
                <div className="surface p-8">
                    <div className="flex items-center justify-between flex-wrap gap-2 mb-6">
                        <div>
                            <h2 className="text-2xl font-bold text-navy">Issue Credential</h2>
                            <p className="text-sm text-muted">Issue verified certificates to enrolled students.</p>
                        </div>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div className="surface-soft p-4">
                            <h3 className="text-sm font-bold text-navy mb-3">Recipient</h3>
                            <label className="form-label">Local Student ID</label>
                            <input
                                type="text"
                                className="form-input mt-2"
                                placeholder="e.g. CSE-2024-001"
                                value={formData.localStudentId}
                                onChange={(e) => setFormData({ ...formData, localStudentId: e.target.value })}
                                required
                            />
                            <p className="text-xs text-muted mt-2">Must be enrolled first.</p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <label className="form-label">Credential Name</label>
                                <input
                                    type="text"
                                    className="form-input mt-2"
                                    placeholder="e.g. Bachelor of Science in CSE"
                                    value={formData.credentialName}
                                    onChange={(e) => setFormData({ ...formData, credentialName: e.target.value })}
                                    required
                                />
                            </div>
                            <div>
                                <label className="form-label">Certificate Type</label>
                                <select
                                    className="form-select mt-2 bg-white"
                                    value={formData.certificateType}
                                    onChange={(e) => setFormData({ ...formData, certificateType: e.target.value })}
                                >
                                    {typeOptions.map((opt) => (
                                        <option key={opt} value={opt}>{opt}</option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {['UNIVERSITY', 'TRAINING_CENTRE'].includes(institutionType) && (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="form-label">Approved Program</label>
                                    <select
                                        className="form-select mt-2 bg-white"
                                        value={formData.programId}
                                        onChange={(e) => setFormData({ ...formData, programId: e.target.value })}
                                    >
                                        <option value="">Select program</option>
                                        {programs.map((p) => (
                                            <option key={p.program_id} value={p.program_id}>{p.program_name}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="form-label">Department / Major</label>
                                    <input
                                        type="text"
                                        className="form-input mt-2"
                                        value={formData.fieldOfStudy}
                                        onChange={(e) => setFormData({ ...formData, fieldOfStudy: e.target.value })}
                                    />
                                </div>
                            </div>
                        )}

                        <div className="surface-soft p-4">
                            <h3 className="text-sm font-bold text-navy mb-3">Academic Details</h3>
                            {['HIGH_SCHOOL', 'COLLEGE', 'MADRASAH'].includes(institutionType) && (
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                    <div>
                                        <label className="form-label">Roll Number</label>
                                        <input className="form-input mt-2" onChange={(e) => handleMetaChange('rollNumber', e.target.value)} />
                                    </div>
                                    <div>
                                        <label className="form-label">Registration Number</label>
                                        <input className="form-input mt-2" onChange={(e) => handleMetaChange('registrationNumber', e.target.value)} />
                                    </div>
                                    <div>
                                        <label className="form-label">Examination Year</label>
                                        <input className="form-input mt-2" onChange={(e) => handleMetaChange('examinationYear', e.target.value)} />
                                    </div>
                                    <div>
                                        <label className="form-label">Board</label>
                                        <select className="form-select mt-2 bg-white" onChange={(e) => handleMetaChange('board', e.target.value)}>
                                            <option value="">Select</option>
                                            {boardOptions.map((b) => <option key={b} value={b}>{b}</option>)}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="form-label">GPA (max 5.0)</label>
                                        <input className="form-input mt-2" onChange={(e) => setFormData({ ...formData, gradeGpa: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="form-label">Passing Year</label>
                                        <input className="form-input mt-2" onChange={(e) => handleMetaChange('passingYear', e.target.value)} />
                                    </div>
                                </div>
                            )}

                            {institutionType === 'TECHNICAL' && (
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                    <div className="col-span-2">
                                        <label className="form-label">Diploma Subject</label>
                                        <input className="form-input mt-2" onChange={(e) => handleMetaChange('diplomaSubject', e.target.value)} />
                                    </div>
                                    <div>
                                        <label className="form-label">Duration</label>
                                        <input className="form-input mt-2" onChange={(e) => handleMetaChange('duration', e.target.value)} />
                                    </div>
                                    <div>
                                        <label className="form-label">Session</label>
                                        <input className="form-input mt-2" onChange={(e) => handleMetaChange('session', e.target.value)} />
                                    </div>
                                    <div>
                                        <label className="form-label">GPA (max 5.0)</label>
                                        <input className="form-input mt-2" onChange={(e) => setFormData({ ...formData, gradeGpa: e.target.value })} />
                                    </div>
                                </div>
                            )}

                            {institutionType === 'UNIVERSITY' && (
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                    <div>
                                        <label className="form-label">Session</label>
                                        <input className="form-input mt-2" onChange={(e) => handleMetaChange('session', e.target.value)} />
                                    </div>
                                    <div>
                                        <label className="form-label">Major</label>
                                        <input className="form-input mt-2" onChange={(e) => setFormData({ ...formData, fieldOfStudy: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="form-label">CGPA (max 4.0)</label>
                                        <input className="form-input mt-2" onChange={(e) => setFormData({ ...formData, gradeGpa: e.target.value })} />
                                    </div>
                                    <div>
                                        <label className="form-label">Degree Class</label>
                                        <input className="form-input mt-2" onChange={(e) => handleMetaChange('degreeClass', e.target.value)} />
                                    </div>
                                    <div>
                                        <label className="form-label">Convocation Date</label>
                                        <input type="date" className="form-input mt-2" onChange={(e) => handleMetaChange('convocationDate', e.target.value)} />
                                    </div>
                                </div>
                            )}

                            {institutionType === 'TRAINING_CENTRE' && (
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                    <div className="col-span-2">
                                        <label className="form-label">Program</label>
                                        <input className="form-input mt-2" onChange={(e) => handleMetaChange('program', e.target.value)} />
                                    </div>
                                    <div>
                                        <label className="form-label">Duration</label>
                                        <input className="form-input mt-2" onChange={(e) => handleMetaChange('duration', e.target.value)} />
                                    </div>
                                    <div>
                                        <label className="form-label">Completion Date</label>
                                        <input type="date" className="form-input mt-2" onChange={(e) => handleMetaChange('completionDate', e.target.value)} />
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="grid grid-cols-2 gap-6">
                            <div>
                                <label className="form-label">Issue Date</label>
                                <input
                                    type="date"
                                    className="form-input mt-2"
                                    value={formData.issueDate}
                                    onChange={(e) => setFormData({ ...formData, issueDate: e.target.value })}
                                    required
                                />
                            </div>
                        </div>

                        <button className="btn-primary w-full">Issue Certificate</button>
                    </form>
                </div>
            </div>
        </div>
    );
};

export default IssueCertificate;
