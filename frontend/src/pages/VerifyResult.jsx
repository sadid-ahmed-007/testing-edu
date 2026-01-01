import { useEffect, useState, useRef } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import QRCode from 'react-qr-code';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

const VerifyResult = () => {
    const { hash } = useParams();
    const [searchParams] = useSearchParams();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const certificateRef = useRef(null);
    const [autoDownloaded, setAutoDownloaded] = useState(false);

    useEffect(() => {
        const verify = async () => {
            try {
                const response = await api.get(`/verify/${hash}`);
                setData(response.data.data);
            } catch (err) {
                if (err.response?.status === 403) {
                    setError('private');
                } else {
                    setError(true);
                }
            } finally {
                setLoading(false);
            }
        };
        verify();
    }, [hash]);

    useEffect(() => {
        const shouldDownload = searchParams.get('download') === '1';
        if (!shouldDownload || autoDownloaded || !data) {
            return;
        }
        setAutoDownloaded(true);
        handleDownload();
    }, [searchParams, autoDownloaded, data]);

    const handleDownload = async () => {
        if (!certificateRef.current) {
            return;
        }

        const canvas = await html2canvas(certificateRef.current, {
            scale: 2,
            useCORS: true,
            backgroundColor: '#ffffff'
        });

        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF('p', 'pt', 'a4');
        const pageWidth = pdf.internal.pageSize.getWidth();
        const imgWidth = pageWidth;
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        const yOffset = imgHeight < pdf.internal.pageSize.getHeight()
            ? (pdf.internal.pageSize.getHeight() - imgHeight) / 2
            : 0;

        pdf.addImage(imgData, 'PNG', 0, yOffset, imgWidth, imgHeight);
        pdf.save(`certificate-${hash}.pdf`);
    };

    const metadata = (() => {
        if (!data?.metadata) return {};
        if (typeof data.metadata === 'string') {
            try {
                return JSON.parse(data.metadata);
            } catch (_) {
                return {};
            }
        }
        return data.metadata;
    })();

    const verifyQrValue = data?.serial
        ? `${window.location.origin}/verify/${data.serial}`
        : `${window.location.origin}/verify/${data?.certificate_hash || ''}`;

    return (
        <div className="app-shell">
            <div className="max-w-5xl mx-auto px-6 py-12 relative z-10">
                <div className="mb-6">
                    <Link to="/" className="text-navy font-semibold underline">{'<- Back to Home'}</Link>
                </div>

                {loading ? (
                    <div className="surface p-8 text-center text-muted">Verifying certificate...</div>
                ) : error ? (
                    <div className="surface p-10 text-center border-t-8 border-red-600">
                        <div className="badge badge-warning mx-auto mb-4">Verification failed</div>
                        <h2 className="text-2xl font-bold text-navy mb-2">
                            {error === 'private' ? 'Certificate not available' : 'Certificate not found'}
                        </h2>
                        <p className="text-muted">
                            {error === 'private'
                                ? 'The holder disabled public sharing for this certificate.'
                                : 'The certificate ID you entered does not exist or has been revoked.'}
                        </p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        <div className="flex justify-end">
                            {searchParams.get('download') === '1' ? (
                                <button onClick={handleDownload} className="btn-primary text-sm">Download PDF</button>
                            ) : (
                                <span className="text-xs text-muted">Certificate download not available for public verification.</span>
                            )}
                        </div>

                        <div ref={certificateRef} className="surface p-8 md:p-10 border-t-8 border-green-600">
                            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-6">
                                <div>
                                    <div className="badge badge-success">Verified Certificate</div>
                                    <h1 className="text-3xl font-bold text-navy mt-3">{data.credential_name}</h1>
                                    <p className="text-sm text-muted mt-2">
                                        Issued by <span className="font-semibold text-slate-900">{data.issuer_name}</span>
                                    </p>
                                    <p className="text-sm text-muted mt-1">Serial: <span className="font-mono text-slate-900">{data.serial}</span></p>
                                </div>
                                <div className="flex flex-col items-center gap-2">
                                    <div className="bg-white p-2 rounded border">
                                        <QRCode value={verifyQrValue} size={96} />
                                    </div>
                                    <p className="text-xs text-muted">Scan to verify</p>
                                </div>
                            </div>

                            <div className="mt-8 grid md:grid-cols-[1.1fr_1fr] gap-8">
                                <div className="surface-soft p-5">
                                    <div className="flex items-center gap-4">
                                        {data.photo_path ? (
                                            <img
                                                src={`http://localhost:5000${data.photo_path}`}
                                                alt="Student"
                                                className="w-20 h-20 rounded-full object-cover border"
                                                crossOrigin="anonymous"
                                            />
                                        ) : (
                                            <div className="w-20 h-20 rounded-full bg-gray-200 flex items-center justify-center text-sm text-gray-500">
                                                N/A
                                            </div>
                                        )}
                                        <div>
                                            <p className="text-xs text-muted uppercase tracking-wide">Awarded To</p>
                                            <p className="text-xl font-semibold text-navy">{data.student_name}</p>
                                            <p className="text-sm text-muted mt-1">{data.certificate_type}</p>
                                        </div>
                                    </div>
                                    <p className="text-sm text-muted mt-4">
                                        This certifies that {data.student_name} has successfully completed the credential and
                                        is recorded in the EduAuth Registry system.
                                    </p>
                                </div>

                                <div className="space-y-3 text-sm text-muted">
                                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                                        <span>Issue Date</span>
                                        <span className="font-semibold text-slate-900">{data.issue_date}</span>
                                    </div>
                                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                                        <span>Status</span>
                                        <span className="font-semibold text-green-700">{data.status}</span>
                                    </div>
                                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                                        <span>Identity Type</span>
                                        <span className="font-semibold text-slate-900">{data.primary_identity_type || 'nid'}</span>
                                    </div>
                                    {data.field_of_study && (
                                        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                                            <span>Field / Major</span>
                                            <span className="font-semibold text-slate-900">{data.field_of_study}</span>
                                        </div>
                                    )}
                                    {(data.grade_gpa || metadata.cgpa) && (
                                        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                                            <span>GPA / CGPA</span>
                                            <span className="font-semibold text-slate-900">{data.grade_gpa || metadata.cgpa}</span>
                                        </div>
                                    )}
                                    {metadata.convocationDate && (
                                        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                                            <span>Convocation Date</span>
                                            <span className="font-semibold text-slate-900">{metadata.convocationDate}</span>
                                        </div>
                                    )}
                                    <div className="text-xs text-muted">
                                        Identity Hash
                                        <div className="font-mono text-slate-800 break-all mt-1">{data.identity_hash}</div>
                                    </div>
                                </div>
                            </div>

                            <div className="mt-8 text-xs text-muted">
                                Digital Signature (SHA-256)
                                <div className="font-mono text-slate-800 bg-slate-100 p-2 rounded mt-2 break-all">
                                    {data.certificate_hash}
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default VerifyResult;
