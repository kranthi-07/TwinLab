/**
 * Branded .twin Hardware Project File Icon
 */
export default function TwinFileIcon({ size = 20, className = "" }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 32 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={className}
            aria-hidden="true"
            style={{ flexShrink: 0 }}
        >
            {/* Document Outline */}
            <path
                d="M6 4C6 2.89543 6.89543 2 8 2H19L26 9V28C26 29.1046 25.1046 30 24 30H8C6.89543 30 6 29.1046 6 28V4Z"
                fill="#0F172A"
                stroke="#38BDF8"
                strokeWidth="1.6"
            />
            {/* Folded Corner */}
            <path d="M19 2V9H26" stroke="#38BDF8" strokeWidth="1.4" strokeLinejoin="round" />
            {/* Mini Circuit Trace */}
            <path
                d="M10 13H14L16 15H22"
                stroke="#FF8A00"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            <circle cx="10" cy="13" r="1.6" fill="#FF8A00" />
            <circle cx="22" cy="15" r="1.6" fill="#38BDF8" />
            {/* .TWIN Pill */}
            <rect x="7.5" y="19.5" width="17" height="7.5" rx="2.5" fill="#0284C7" />
            <text
                x="16"
                y="25"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="5.4"
                fontWeight="800"
                fontFamily="ui-monospace, SFMono-Regular, monospace"
            >
                .TWIN
            </text>
        </svg>
    );
}
