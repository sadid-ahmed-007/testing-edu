const nodemailer = require('nodemailer');

const getTransporter = () => {
    const host = process.env.SMTP_HOST;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    const port = Number(process.env.SMTP_PORT || 587);
    const secure = process.env.SMTP_SECURE === 'true' || port === 465;

    if (!host || !user || !pass) {
        console.warn('Email disabled: missing SMTP configuration.');
        return null;
    }

    return nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass }
    });
};

const getFromAddress = () => {
    return process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@eduauth.local';
};

const escapeHtml = (value) => {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
};

const renderDetailsHtml = (details) => {
    if (!details || typeof details !== 'object') return '';
    const items = Object.entries(details)
        .filter(([, value]) => value !== null && value !== undefined && value !== '')
        .map(([label, value]) => `<li><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</li>`);
    if (items.length === 0) return '';
    return `<p>Submitted details:</p><ul>${items.join('')}</ul>`;
};

const renderDetailsText = (details) => {
    if (!details || typeof details !== 'object') return '';
    const lines = Object.entries(details)
        .filter(([, value]) => value !== null && value !== undefined && value !== '')
        .map(([label, value]) => `${label}: ${value}`);
    if (lines.length === 0) return '';
    return `Submitted details:\n${lines.join('\n')}`;
};

const sendEmail = async ({ to, subject, text, html }) => {
    const transporter = getTransporter();
    if (!transporter) {
        return { skipped: true };
    }

    return transporter.sendMail({
        from: getFromAddress(),
        to,
        subject,
        text,
        html
    });
};

const sendAccountApprovedEmail = async ({ to, role, name }) => {
    if (!to) {
        return { skipped: true };
    }

    const safeName = name ? ` ${name}` : '';
    const subject = 'Your EduAuth account is approved';
    const text = `Hello${safeName}, your ${role} account has been approved. You can now log in to EduAuth Registry.`;
    const html = `<p>Hello${safeName},</p>
<p>Your <strong>${role}</strong> account has been approved. You can now log in to EduAuth Registry.</p>`;

    return sendEmail({ to, subject, text, html });
};

const sendEmailVerificationEmail = async ({ to, token }) => {
    if (!to || !token) return { skipped: true };
    const appUrl = (process.env.APP_BASE_URL || '').replace(/\/$/, '');
    const verifyUrl = appUrl
        ? `${appUrl}/verify-email?token=${encodeURIComponent(token)}`
        : token;
    const subject = 'Verify your EduAuth email';
    const text = `Please verify your email within 24 hours: ${verifyUrl}`;
    const html = `<p>Please verify your email within 24 hours:</p><p><a href="${verifyUrl}">${verifyUrl}</a></p>`;
    return sendEmail({ to, subject, text, html });
};

const sendPasswordResetEmail = async ({ to, token }) => {
    if (!to || !token) return { skipped: true };
    const appUrl = (process.env.APP_BASE_URL || '').replace(/\/$/, '');
    const resetUrl = appUrl
        ? `${appUrl}/reset-password?token=${encodeURIComponent(token)}`
        : token;
    const subject = 'Reset your EduAuth password';
    const text = `Use this link to reset your password within 1 hour: ${resetUrl}`;
    const html = `<p>Use this link to reset your password within 1 hour:</p><p><a href="${resetUrl}">${resetUrl}</a></p>`;
    return sendEmail({ to, subject, text, html });
};

const sendCertificateIssuedEmail = async ({
    to,
    studentName,
    credentialName,
    issuerName,
    certificateHash,
    serial
}) => {
    if (!to) {
        return { skipped: true };
    }

    const appUrl = (process.env.APP_BASE_URL || 'http://localhost:5173').replace(/\/$/, '');
    const verifyUrl = `${appUrl}/verify/${serial || certificateHash}`;
    const subject = 'Your EduAuth certificate is available';
    const text = `Hello ${studentName || 'Student'}, your certificate "${credentialName}" from ${issuerName} is now available.${serial ? ` Serial: ${serial}.` : ''} Verify link: ${verifyUrl}`;
    const html = `<p>Hello ${studentName || 'Student'},</p>
<p>Your certificate "<strong>${credentialName}</strong>" from <strong>${issuerName}</strong> is now available.</p>
${serial ? `<p>Serial: <strong>${serial}</strong></p>` : ''}
<p>Verify: <a href="${verifyUrl}">${verifyUrl}</a></p>`;

    return sendEmail({ to, subject, text, html });
};

const sendInstitutionAccessEmail = async ({ to, institutionName, canIssue, reason }) => {
    if (!to) {
        return { skipped: true };
    }

    const statusText = canIssue ? 'enabled' : 'disabled';
    const subject = `EduAuth certificate issuing ${statusText}`;
    const text = `Hello ${institutionName || 'Institution'}, your certificate issuing access has been ${statusText} by the authority.${reason ? ` Reason: ${reason}` : ''}`;
    const html = `<p>Hello ${institutionName || 'Institution'},</p>
<p>Your certificate issuing access has been <strong>${statusText}</strong> by the authority.</p>
${reason ? `<p>Reason: ${reason}</p>` : ''}`;

    return sendEmail({ to, subject, text, html });
};

const sendProfileRequestReceivedEmail = async ({ to, studentName }) => {
    if (!to) {
        return { skipped: true };
    }

    const subject = 'We received your profile update request';
    const text = `Hello ${studentName || 'Student'}, your profile update request has been received and is pending review by the authority.`;
    const html = `<p>Hello ${studentName || 'Student'},</p>
<p>Your profile update request has been received and is pending review by the authority.</p>`;

    return sendEmail({ to, subject, text, html });
};

const sendProfileRequestDecisionEmail = async ({ to, studentName, status, comment }) => {
    if (!to) {
        return { skipped: true };
    }

    const normalizedStatus = status === 'approved' ? 'approved' : 'rejected';
    const subject = `Your profile update request was ${normalizedStatus}`;
    const text = `Hello ${studentName || 'Student'}, your profile update request was ${normalizedStatus}.${comment ? ` Comment: ${comment}` : ''}`;
    const html = `<p>Hello ${studentName || 'Student'},</p>
<p>Your profile update request was <strong>${normalizedStatus}</strong>.</p>
${comment ? `<p>Comment: ${comment}</p>` : ''}`;

    return sendEmail({ to, subject, text, html });
};

const sendRegistrationDecisionEmail = async ({ to, role, name, approved, reason, details }) => {
    if (!to) return { skipped: true };
    const subject = approved
        ? 'Your EduAuth registration was approved'
        : 'Your EduAuth registration was rejected';
    const statusText = approved ? 'approved' : 'rejected';
    const textParts = [
        `Hello ${name || ''}, your ${role} registration was ${statusText}.`,
        reason ? `Reason: ${reason}` : '',
        renderDetailsText(details)
    ].filter(Boolean);
    const text = textParts.join('\n');
    const html = `<p>Hello ${escapeHtml(name || '')},</p>
<p>Your <strong>${escapeHtml(role)}</strong> registration was <strong>${statusText}</strong>.</p>
${reason ? `<p>Reason: ${escapeHtml(reason)}</p>` : ''}
${renderDetailsHtml(details)}`;
    return sendEmail({ to, subject, text, html });
};

const sendProgramDecisionEmail = async ({ to, programName, action, comment }) => {
    if (!to || !programName) return { skipped: true };
    const approved = action === 'approve';
    const subject = approved
        ? `Program "${programName}" approved`
        : `Program "${programName}" rejected`;
    const text = `Your program "${programName}" was ${approved ? 'approved' : 'rejected'}.${comment ? ' Comment: ' + comment : ''}`;
    const html = `<p>Your program "<strong>${programName}</strong>" was <strong>${approved ? 'approved' : 'rejected'}</strong>.</p>${comment ? `<p>Comment: ${comment}</p>` : ''}`;
    return sendEmail({ to, subject, text, html });
};

const sendIssueConfirmationEmail = async ({ to, ticketNumber }) => {
    if (!to || !ticketNumber) return { skipped: true };
    const subject = `Issue received - Ticket ${ticketNumber}`;
    const text = `We received your ticket ${ticketNumber}. Our team will review and respond.`;
    const html = `<p>We received your ticket <strong>${ticketNumber}</strong>. Our team will review and respond.</p>`;
    return sendEmail({ to, subject, text, html });
};

module.exports = {
    sendEmail,
    sendAccountApprovedEmail,
    sendEmailVerificationEmail,
    sendPasswordResetEmail,
    sendCertificateIssuedEmail,
    sendInstitutionAccessEmail,
    sendProfileRequestReceivedEmail,
    sendProfileRequestDecisionEmail,
    sendRegistrationDecisionEmail,
    sendProgramDecisionEmail,
    sendIssueConfirmationEmail
};
