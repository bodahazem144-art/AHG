import React, { useId } from 'react';
import { ScreenId } from '../engine/types';

export type DigitalIconKind =
  | ScreenId
  | 'emergency'
  | 'volume'
  | 'torch'
  | 'brightness'
  | 'dnd'
  | 'battery';

interface Digital3DIconProps {
  kind: DigitalIconKind;
  active?: boolean;
  size?: number;
  className?: string;
}

/**
 * Custom multi-layered 3D Digital SVG icon system with glass depth fills,
 * radial specular highlights, and luminous rims.
 */
export const Digital3DIcon: React.FC<Digital3DIconProps> = ({
  kind,
  active = false,
  size = 24,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const gradMain = `g_main_${uid}`;
  const gradGlass = `g_glass_${uid}`;
  const gradCore = `g_core_${uid}`;
  const gradRim = `g_rim_${uid}`;
  const filterGlow = `f_glow_${uid}`;

  const primaryStart =
    kind === 'emergency'
      ? '#FCA5A5'
      : active
        ? '#FDE68A'
        : '#DDD6FE';
  const primaryEnd =
    kind === 'emergency'
      ? '#DC2626'
      : active
        ? '#A855F7'
        : '#6D28D9';

  const coreStart = kind === 'emergency' ? '#EF4444' : active ? '#D4AF37' : '#A855F7';
  const coreEnd = kind === 'emergency' ? '#7F1D1D' : '#3B0764';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 transition-transform duration-200 ${active ? 'scale-105' : ''} ${className}`}
    >
      <defs>
        <linearGradient id={gradMain} x1="4" y1="3" x2="28" y2="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={primaryStart} />
          <stop offset="52%" stopColor={active ? '#C084FC' : '#8B5CF6'} />
          <stop offset="100%" stopColor={primaryEnd} />
        </linearGradient>

        <linearGradient id={gradGlass} x1="5" y1="4" x2="26" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
          <stop offset="45%" stopColor="#A855F7" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#090714" stopOpacity="0.55" />
        </linearGradient>

        <radialGradient id={gradCore} cx="35%" cy="28%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.75" />
          <stop offset="45%" stopColor={coreStart} stopOpacity="0.92" />
          <stop offset="100%" stopColor={coreEnd} stopOpacity="0.95" />
        </radialGradient>

        <linearGradient id={gradRim} x1="4" y1="2" x2="28" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.75" />
          <stop offset="50%" stopColor={active ? '#F5D061' : '#C4B5FD'} stopOpacity="0.45" />
          <stop offset="100%" stopColor="#6D28D9" stopOpacity="0.2" />
        </linearGradient>

        <filter id={filterGlow} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow
            dx="0"
            dy="2.2"
            stdDeviation="1.8"
            floodColor={kind === 'emergency' ? '#EF4444' : active ? '#D4AF37' : '#7C3AED'}
            floodOpacity="0.48"
          />
        </filter>
      </defs>

      {/* Subtle 3D glass base halo behind icon */}
      <circle
        cx="16"
        cy="16"
        r="13"
        fill={`url(#${gradGlass})`}
        stroke={`url(#${gradRim})`}
        strokeOpacity={active ? 0.55 : 0.24}
        strokeWidth="0.9"
      />
      {/* Top 3D specular curved highlight */}
      <path
        d="M8.5 9.2C10.9 6.6 14.3 5.5 18.2 5.9"
        stroke="#FFFFFF"
        strokeOpacity="0.48"
        strokeWidth="1.15"
        strokeLinecap="round"
      />

      <g filter={`url(#${filterGlow})`}>
        {kind === 'assistant' && (
          <>
            <rect
              x="12"
              y="5.5"
              width="8"
              height="12.5"
              rx="4"
              fill={`url(#${gradCore})`}
              stroke={`url(#${gradRim})`}
              strokeWidth="1.1"
            />
            <path d="M14 9.5H18M14 12.2H17" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1.1" strokeLinecap="round" />
            <path
              d="M9.5 14.2C9.5 17.9 12.4 20.6 16 20.6C19.6 20.6 22.5 17.9 22.5 14.2"
              stroke={`url(#${gradMain})`}
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <path
              d="M16 20.6V25M12.5 25H19.5"
              stroke={`url(#${gradMain})`}
              strokeWidth="1.9"
              strokeLinecap="round"
            />
          </>
        )}

        {kind === 'dashboard' && (
          <>
            <rect x="7" y="7" width="8" height="8.5" rx="2.4" fill={`url(#${gradCore})`} stroke={`url(#${gradRim})`} strokeWidth="1" />
            <rect x="17" y="7" width="8" height="5.5" rx="2" fill={`url(#${gradMain})`} fillOpacity="0.85" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="0.8" />
            <rect x="17" y="14.5" width="8" height="10.5" rx="2.4" fill={`url(#${gradCore})`} stroke={`url(#${gradRim})`} strokeWidth="1" />
            <rect x="7" y="17.5" width="8" height="7.5" rx="2" fill={`url(#${gradMain})`} fillOpacity="0.78" stroke="#FFFFFF" strokeOpacity="0.32" strokeWidth="0.8" />
          </>
        )}

        {kind === 'commands' && (
          <>
            <path d="M8 10.5H24M8 16H24M8 21.5H24" stroke={`url(#${gradMain})`} strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.7" />
            <circle cx="12.5" cy="10.5" r="2.6" fill={`url(#${gradCore})`} stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="0.9" />
            <circle cx="20.5" cy="16" r="2.6" fill={`url(#${gradCore})`} stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="0.9" />
            <circle cx="14.5" cy="21.5" r="2.6" fill={`url(#${gradCore})`} stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="0.9" />
          </>
        )}

        {kind === 'favorites' && (
          <>
            <path
              d="M16 6.2L18.9 12.1L25.4 13L20.7 17.6L21.8 24.1L16 21L10.2 24.1L11.3 17.6L6.6 13L13.1 12.1L16 6.2Z"
              fill={`url(#${gradCore})`}
              stroke={`url(#${gradRim})`}
              strokeWidth="1.15"
              strokeLinejoin="round"
            />
            <path d="M16 7.8L17.4 12.4L16 15.5L14.6 12.4L16 7.8Z" fill="#FFFFFF" fillOpacity="0.35" />
          </>
        )}

        {kind === 'apps' && (
          <>
            <rect x="7.5" y="9" width="12.5" height="14.5" rx="3.2" fill={`url(#${gradMain})`} fillOpacity="0.45" stroke="#FFFFFF" strokeOpacity="0.3" strokeWidth="0.9" />
            <rect x="11.5" y="7" width="13" height="16" rx="3.4" fill={`url(#${gradCore})`} stroke={`url(#${gradRim})`} strokeWidth="1.1" />
            <circle cx="18" cy="20" r="1.1" fill="#FFFFFF" fillOpacity="0.85" />
            <path d="M14.5 11.5H21.5" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.2" strokeLinecap="round" />
          </>
        )}

        {kind === 'contacts' && (
          <>
            <circle cx="16" cy="11.5" r="4.1" fill={`url(#${gradCore})`} stroke={`url(#${gradRim})`} strokeWidth="1.05" />
            <path
              d="M8.5 23.8C9.2 19.8 12.1 17.6 16 17.6C19.9 17.6 22.8 19.8 23.5 23.8"
              fill={`url(#${gradCore})`}
              fillOpacity="0.88"
              stroke={`url(#${gradRim})`}
              strokeWidth="1.15"
              strokeLinecap="round"
            />
          </>
        )}

        {kind === 'history' && (
          <>
            <circle cx="16" cy="16" r="8.6" fill={`url(#${gradCore})`} fillOpacity="0.38" stroke={`url(#${gradMain})`} strokeWidth="1.8" />
            <path d="M16 11.2V16.2L19.6 18.6" stroke="#FFFFFF" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="16" cy="16" r="1.5" fill="#FDE68A" />
          </>
        )}

        {kind === 'permissions' && (
          <>
            <path
              d="M16 6.2L23.6 9.2V15.4C23.6 20.4 20.2 24.3 16 25.8C11.8 24.3 8.4 20.4 8.4 15.4V9.2L16 6.2Z"
              fill={`url(#${gradCore})`}
              stroke={`url(#${gradRim})`}
              strokeWidth="1.15"
              strokeLinejoin="round"
            />
            <path d="M12.5 15.8L15 18.4L20 13.1" stroke="#FFFFFF" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}

        {kind === 'security' && (
          <>
            <rect x="9.5" y="13.5" width="13" height="10.8" rx="3" fill={`url(#${gradCore})`} stroke={`url(#${gradRim})`} strokeWidth="1.1" />
            <path
              d="M12 13.5V10.8C12 8.5 13.8 6.8 16 6.8C18.2 6.8 20 8.5 20 10.8V13.5"
              stroke={`url(#${gradMain})`}
              strokeWidth="1.9"
              strokeLinecap="round"
            />
            <circle cx="16" cy="18.6" r="1.7" fill="#FFFFFF" />
            <path d="M16 19.9V21.7" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" />
          </>
        )}

        {kind === 'settings' && (
          <>
            <path
              d="M16 7.5L17.9 9.5L20.7 9.1L21.3 11.8L23.9 13L22.9 15.7L24.5 18L22.3 19.8L22.3 22.6L19.6 22.8L18 25L15.4 23.7L12.7 24.5L11.5 21.9L8.8 21.3L9.1 18.5L7.3 16.5L9.1 14.3L8.8 11.5L11.5 10.9L12.7 8.3L15.4 9.1L16 7.5Z"
              fill={`url(#${gradCore})`}
              stroke={`url(#${gradRim})`}
              strokeWidth="1"
              strokeLinejoin="round"
            />
            <circle cx="16" cy="16.2" r="3.4" fill="#090714" stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1.15" />
          </>
        )}

        {kind === 'emergency' && (
          <>
            <path
              d="M12 6.8H20L25.2 12V20L20 25.2H12L6.8 20V12L12 6.8Z"
              fill={`url(#${gradCore})`}
              stroke="#FCA5A5"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path d="M16 11.2V17" stroke="#FFFFFF" strokeWidth="2.1" strokeLinecap="round" />
            <circle cx="16" cy="20.6" r="1.25" fill="#FFFFFF" />
          </>
        )}

        {kind === 'volume' && (
          <>
            <path d="M8.5 13.5H12.2L17.4 9.2V22.8L12.2 18.5H8.5V13.5Z" fill={`url(#${gradCore})`} stroke={`url(#${gradRim})`} strokeWidth="1.05" strokeLinejoin="round" />
            <path d="M20.2 12.6C21.5 14 21.5 18 20.2 19.4M22.8 10.2C25 12.8 25 19.2 22.8 21.8" stroke={`url(#${gradMain})`} strokeWidth="1.7" strokeLinecap="round" />
          </>
        )}

        {kind === 'torch' && (
          <>
            <path d="M11 7.2H21L19.4 12.5H12.6L11 7.2Z" fill={`url(#${gradMain})`} stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="0.9" />
            <rect x="13.2" y="12.5" width="5.6" height="12.2" rx="2.2" fill={`url(#${gradCore})`} stroke={`url(#${gradRim})`} strokeWidth="1" />
            <circle cx="16" cy="16.5" r="1.2" fill="#FDE68A" />
          </>
        )}

        {kind === 'brightness' && (
          <>
            <circle cx="16" cy="16" r="4.6" fill={`url(#${gradCore})`} stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="1" />
            <path
              d="M16 7.5V9.5M16 22.5V24.5M7.5 16H9.5M22.5 16H24.5M10 10L11.4 11.4M20.6 20.6L22 22M22 10L20.6 11.4M11.4 20.6L10 22"
              stroke={`url(#${gradMain})`}
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </>
        )}

        {kind === 'dnd' && (
          <>
            <path
              d="M21.4 19.2C19.8 20.1 17.9 20.4 16 19.8C12.7 18.8 10.9 15.3 11.9 12C12.4 10.4 13.5 9.1 14.9 8.3C10.9 8.7 7.9 12.1 8.1 16.2C8.3 20.6 12 24 16.4 23.9C19.2 23.8 21.7 22.3 23.1 19.9C22.5 19.7 22 19.5 21.4 19.2Z"
              fill={`url(#${gradCore})`}
              stroke={`url(#${gradRim})`}
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
          </>
        )}

        {kind === 'battery' && (
          <>
            <rect x="8" y="11" width="14.5" height="10" rx="2.5" fill={`url(#${gradCore})`} fillOpacity="0.45" stroke={`url(#${gradRim})`} strokeWidth="1.2" />
            <rect x="22.8" y="13.8" width="2" height="4.4" rx="1" fill={`url(#${gradMain})`} />
            <path d="M16.2 12.8L13.5 16.2H16L14.8 19.4L18.2 15.8H15.6L16.2 12.8Z" fill="#FDE68A" />
          </>
        )}
      </g>
    </svg>
  );
};
