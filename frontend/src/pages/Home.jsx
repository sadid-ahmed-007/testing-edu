import { Link } from 'react-router-dom';

const Home = () => {
    return (
        <div className="app-shell">
            <header className="bg-navy text-white relative z-10">
                <div className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
                    <div className="text-xl font-bold tracking-wide">EduAuth Registry</div>
                    <nav className="hidden md:flex items-center gap-6 text-sm text-white/80">
                        <Link to="/verify" className="hover:text-white">Verify</Link>
                        <Link to="/login" className="hover:text-white">Login</Link>
                        <Link to="/register" className="hover:text-white">Register</Link>
                    </nav>
                    <div className="flex items-center gap-3">
                        <Link to="/verify" className="btn-outline btn-outline-light text-sm">Verify</Link>
                        <Link to="/register" className="btn-primary text-sm">Get Started</Link>
                    </div>
                </div>
            </header>

            <main className="relative z-10">
                <section className="max-w-6xl mx-auto px-6 py-14 grid lg:grid-cols-2 gap-12 items-center">
                    <div className="fade-up">
                        <div className="inline-flex items-center gap-2 bg-white/70 text-navy px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide">
                            National Registry
                        </div>
                        <h1 className="text-4xl md:text-5xl font-bold leading-tight text-navy mt-4">
                            Academic Verification, Built for Trust and Privacy
                        </h1>
                        <p className="mt-4 text-muted text-lg">
                            EduAuth Registry centralizes student credentials for Bangladesh with SHA-256 identity
                            hashing, admin governance, and instant public verification using QR codes and short serials.
                        </p>
                        <div className="mt-6 flex flex-wrap gap-3">
                            <Link to="/verify" className="btn-primary">Verify a Certificate</Link>
                            <Link to="/register" className="btn-outline">Create Account</Link>
                        </div>
                        <div className="mt-6 flex flex-wrap gap-3 text-xs text-muted">
                            <span className="surface-soft px-3 py-1">SHA-256 identity protection</span>
                            <span className="surface-soft px-3 py-1">Admin approval workflow</span>
                            <span className="surface-soft px-3 py-1">QR + serial verification</span>
                        </div>
                    </div>
                    <div className="surface p-6 fade-up">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-xs text-muted uppercase tracking-wide">Certificate Preview</p>
                                <h2 className="text-2xl font-bold text-navy mt-2">Verified Credential</h2>
                            </div>
                            <span className="badge badge-success">Verified</span>
                        </div>
                        <div className="mt-6 space-y-3 text-sm text-muted">
                            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                                <span>Student</span>
                                <span className="font-semibold text-slate-900">A. Rahman</span>
                            </div>
                            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                                <span>Institution</span>
                                <span className="font-semibold text-slate-900">Dhaka University</span>
                            </div>
                            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                                <span>Serial</span>
                                <span className="font-mono text-slate-900">A7K9M3X</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span>Issued</span>
                                <span className="font-semibold text-slate-900">2025-01-15</span>
                            </div>
                        </div>
                        <div className="mt-6 surface-soft p-4 text-xs text-muted">
                            Verification is public and requires no login. Recruiters can scan the QR code or enter the serial.
                        </div>
                    </div>
                </section>

                <section className="max-w-6xl mx-auto px-6 pb-8 grid md:grid-cols-3 gap-6">
                    {[
                        { title: 'Institutions', value: '150+' },
                        { title: 'Verified Certificates', value: '25,000+' },
                        { title: 'Active Students', value: '60,000+' }
                    ].map((stat) => (
                        <div key={stat.title} className="surface p-6">
                            <p className="text-muted text-sm">{stat.title}</p>
                            <p className="text-3xl font-bold text-navy mt-2">{stat.value}</p>
                        </div>
                    ))}
                </section>

                <section className="max-w-6xl mx-auto px-6 py-12">
                    <div className="flex items-center justify-between flex-wrap gap-4 mb-6">
                        <h2 className="text-2xl font-bold text-navy">Why EduAuth Registry</h2>
                        <Link to="/register" className="text-sm font-semibold text-navy underline">Start Registration</Link>
                    </div>
                    <div className="grid md:grid-cols-2 gap-6">
                        {[
                            {
                                title: 'Secure Identity',
                                desc: 'Identity numbers are hashed before storage, protecting privacy without sacrificing verification.'
                            },
                            {
                                title: 'Governance First',
                                desc: 'Admins approve registrations and profile changes to prevent misuse and maintain trust.'
                            },
                            {
                                title: 'Smart Enrollment',
                                desc: 'Institutions must enroll students first, creating a verified handshake before issuing.'
                            },
                            {
                                title: 'Instant Verification',
                                desc: 'Recruiters can verify certificates publicly using serials or QR codes in seconds.'
                            }
                        ].map((item) => (
                            <div key={item.title} className="surface p-6">
                                <h3 className="text-lg font-bold text-navy">{item.title}</h3>
                                <p className="text-sm text-muted mt-2">{item.desc}</p>
                            </div>
                        ))}
                    </div>
                </section>

                <section className="max-w-6xl mx-auto px-6 pb-16">
                    <h2 className="text-2xl font-bold text-navy mb-6">How It Works</h2>
                    <div className="grid md:grid-cols-3 gap-6">
                        {[
                            { title: 'Register', desc: 'Students and institutions register with verified identity documents.' },
                            { title: 'Approve', desc: 'Admins approve accounts and review sensitive profile changes.' },
                            { title: 'Verify', desc: 'Public verification via serial or QR without login.' }
                        ].map((step, i) => (
                            <div key={step.title} className="surface p-6">
                                <div className="text-xs text-muted">Step {i + 1}</div>
                                <h3 className="font-bold text-navy mt-2">{step.title}</h3>
                                <p className="text-sm text-muted mt-2">{step.desc}</p>
                            </div>
                        ))}
                    </div>
                </section>
            </main>

            <footer className="bg-navy text-white relative z-10">
                <div className="max-w-6xl mx-auto px-6 py-10 grid md:grid-cols-4 gap-6 text-sm">
                    <div>
                        <h4 className="font-bold mb-2">Quick Links</h4>
                        <ul className="space-y-1 text-white/80">
                            <li><Link to="/verify" className="hover:text-white">Verify</Link></li>
                            <li><Link to="/login" className="hover:text-white">Login</Link></li>
                            <li><Link to="/register" className="hover:text-white">Register</Link></li>
                        </ul>
                    </div>
                    <div>
                        <h4 className="font-bold mb-2">Legal</h4>
                        <ul className="space-y-1 text-white/80">
                            <li>Terms</li>
                            <li>Privacy</li>
                            <li>Cookie Policy</li>
                        </ul>
                    </div>
                    <div>
                        <h4 className="font-bold mb-2">Support</h4>
                        <ul className="space-y-1 text-white/80">
                            <li>Help Center</li>
                            <li>FAQs</li>
                            <li>Contact</li>
                        </ul>
                    </div>
                    <div>
                        <h4 className="font-bold mb-2">Developer</h4>
                        <ul className="space-y-1 text-white/80">
                            <li>GitHub</li>
                            <li>LinkedIn</li>
                            <li>WhatsApp</li>
                        </ul>
                    </div>
                </div>
                <div className="text-center text-xs py-4 border-t border-white/10">
                    Copyright {new Date().getFullYear()} EduAuth Registry. All rights reserved.
                </div>
            </footer>
        </div>
    );
};

export default Home;
