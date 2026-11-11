const ArchitecturalLinesSvg = ({ variant = 'landing' }) => {
    if (variant === 'login') {
        return (
            <svg
                className="position-absolute top-0 start-0 w-100 h-100"
                style={{ opacity: 0.07, pointerEvents: 'none', zIndex: 0 }}
                viewBox="0 0 800 640"
                fill="none"
                preserveAspectRatio="xMidYMax slice"
                aria-hidden="true"
            >
                <g stroke="#ffffff" strokeWidth="1.3">
                    <path d="M80 580 H720 M240 580 V260 L400 165 L560 260 V580 M355 580 V410 C355 360 445 360 445 410 V580" />
                    <path d="M365 165 V98 L400 65 L435 98 V165" />
                </g>
            </svg>
        );
    }

    return (
        <svg
            className="position-absolute top-0 start-0 w-100 h-100"
            style={{ opacity: 0.07, pointerEvents: 'none', zIndex: 0 }}
            viewBox="0 0 1200 640"
            fill="none"
            preserveAspectRatio="xMidYMax slice"
            aria-hidden="true"
        >
            <g stroke="#ffffff" strokeWidth="1.3">
                <path d="M120 560 H1080 M180 560 V330 L260 280 L340 330 V560 M420 560 V260 L600 175 L780 260 V560 M860 560 V330 L940 280 L1020 330 V560" />
                <path d="M560 175 V105 L600 72 L640 105 V175 M600 125 A22 22 0 1 0 600.1 125 M515 560 V415 C515 365 685 365 685 415 V560 M230 430 V360 C230 340 290 340 290 360 V430 M910 430 V360 C910 340 970 340 970 360 V430" />
            </g>
        </svg>
    );
};

export default ArchitecturalLinesSvg;

