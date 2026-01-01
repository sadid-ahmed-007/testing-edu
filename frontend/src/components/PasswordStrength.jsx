const RULES = [
    {
        id: 'length',
        label: 'At least 8 characters',
        test: (value) => value.length >= 8
    },
    {
        id: 'lower',
        label: 'One lowercase letter',
        test: (value) => /[a-z]/.test(value)
    },
    {
        id: 'upper',
        label: 'One uppercase letter',
        test: (value) => /[A-Z]/.test(value)
    },
    {
        id: 'number',
        label: 'One number',
        test: (value) => /\d/.test(value)
    },
    {
        id: 'special',
        label: 'One special character',
        test: (value) => /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(value)
    }
];

const getStrengthLabel = (value, passed) => {
    if (!value) return 'None';
    if (passed <= 2) return 'Weak';
    if (passed <= 4) return 'Medium';
    return 'Strong';
};

const getStrengthColor = (label) => {
    if (label === 'Strong') return 'bg-green-600';
    if (label === 'Medium') return 'bg-yellow-500';
    if (label === 'Weak') return 'bg-red-500';
    return 'bg-gray-300';
};

const PasswordStrength = ({ password = '', variant = 'inline' }) => {
    const value = password || '';
    const checks = RULES.map((rule) => ({ ...rule, ok: rule.test(value) }));
    const passed = checks.filter((rule) => rule.ok).length;
    const strengthLabel = getStrengthLabel(value, passed);
    const strengthPercent = Math.round((passed / RULES.length) * 100);
    const barClass = getStrengthColor(strengthLabel);
    const isPopover = variant === 'popover';

    return (
        <div className={isPopover ? 'surface p-3 text-xs w-64' : 'mt-2 text-xs'}>
            {isPopover && (
                <div className="text-[10px] uppercase tracking-wide text-gray-500 mb-2">Password requirements</div>
            )}
            <div className="flex items-center justify-between text-gray-600">
                <span>
                    Password strength: <span className="font-semibold text-gray-700">{strengthLabel}</span>
                </span>
                <span>{strengthPercent}%</span>
            </div>
            <div className="mt-1 h-1.5 w-full bg-gray-200 rounded">
                <div className={`h-1.5 rounded ${barClass}`} style={{ width: `${strengthPercent}%` }} />
            </div>
            <ul className="mt-2 space-y-1">
                {checks.map((rule) => (
                    <li key={rule.id} className={rule.ok ? 'text-green-600' : 'text-gray-500'}>
                        {rule.ok ? 'OK' : 'Missing'} - {rule.label}
                    </li>
                ))}
            </ul>
        </div>
    );
};

export default PasswordStrength;
