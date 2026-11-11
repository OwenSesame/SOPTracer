import { useEffect, useRef, useState } from 'react';

const prefersReducedMotion = () => (
    typeof window !== 'undefined'
    && window.matchMedia
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
);

/**
 * Lightweight GPU scroll-reveal wrapper using IntersectionObserver.
 * Triggers one-way by default to avoid flickering during rapid upward scanning.
 */
export const ScrollReveal = ({
    children,
    className = '',
    style,
    delay = 0,
    once = true
}) => {
    const ref = useRef(null);
    const [visible, setVisible] = useState(() => prefersReducedMotion());

    useEffect(() => {
        if (visible && once) return undefined;
        const el = ref.current;
        if (!el) return undefined;

        if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
            setVisible(true);
            return undefined;
        }

        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.96) {
            setVisible(true);
            if (once) return undefined;
        }

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    setVisible(true);
                    if (once) observer.unobserve(el);
                } else if (!once) {
                    setVisible(false);
                }
            },
            { threshold: 0.08, rootMargin: '0px 0px -32px 0px' }
        );

        observer.observe(el);
        return () => observer.disconnect();
    }, [once, visible]);

    return (
        <div
            ref={ref}
            className={`sr-reveal ${visible ? 'is-visible' : ''} ${className}`.trim()}
            style={{
                ...(delay > 0 ? { transitionDelay: `${delay}ms` } : {}),
                ...style
            }}
        >
            {children}
        </div>
    );
};

/**
 * Animates numeric KPI readouts via direct DOM updates in requestAnimationFrame,
 * preventing React state churn across animation frames.
 */
export const CountUpNumber = ({
    target,
    start = 0,
    prefix = '',
    suffix = '',
    duration = 900,
    className = '',
    style
}) => {
    const spanRef = useRef(null);
    const hasAnimatedRef = useRef(false);

    useEffect(() => {
        const el = spanRef.current;
        if (!el) return undefined;

        const finalText = `${prefix}${target}${suffix}`;
        if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
            el.textContent = finalText;
            return undefined;
        }

        const runCount = () => {
            if (hasAnimatedRef.current) {
                el.textContent = finalText;
                return;
            }
            hasAnimatedRef.current = true;
            const startTime = performance.now();

            const tick = (now) => {
                const elapsed = Math.min(1, (now - startTime) / duration);
                const eased = 1 - Math.pow(1 - elapsed, 3);
                const current = Math.round(start + (target - start) * eased);
                el.textContent = `${prefix}${current}${suffix}`;
                if (elapsed < 1) {
                    requestAnimationFrame(tick);
                } else {
                    el.textContent = finalText;
                }
            };

            requestAnimationFrame(tick);
        };

        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.96) {
            runCount();
            return undefined;
        }

        el.textContent = `${prefix}${start}${suffix}`;

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (entry.isIntersecting) {
                    runCount();
                    observer.unobserve(el);
                }
            },
            { threshold: 0.15, rootMargin: '0px 0px -24px 0px' }
        );

        observer.observe(el);
        return () => observer.disconnect();
    }, [duration, prefix, start, suffix, target]);

    return (
        <span
            ref={spanRef}
            className={className}
            style={{ fontVariantNumeric: 'tabular-nums', ...style }}
        >
            {prefix}{target}{suffix}
        </span>
    );
};
