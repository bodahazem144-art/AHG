import React, { useRef, useState } from 'react';

interface Digital3DCardProps {
  children: React.ReactNode;
  className?: string;
  intensity?: number;
}

/**
 * Interactive 3D spatial depth card with subtle pointer-tracked tilt
 * and dynamic radial specular glass sheen. Respects reduced motion.
 */
export const Digital3DCard: React.FC<Digital3DCardProps> = ({
  children,
  className = '',
  intensity = 4.2,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 25, hovered: false });

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * 2 * intensity;
    const rx = (0.5 - py) * 2 * intensity;
    setTilt({
      rx: Number(rx.toFixed(2)),
      ry: Number(ry.toFixed(2)),
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
      hovered: true,
    });
  };

  const handleLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 25, hovered: false });
  };

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`digital-3d-stage ${className}`}
      style={{
        transform: `perspective(1100px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
        style={{
          opacity: tilt.hovered ? 0.95 : 0.35,
          background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(168,85,247,0.16), rgba(255,255,255,0.06) 28%, transparent 62%)`,
        }}
      />
      {children}
    </div>
  );
};
