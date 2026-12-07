import React from 'react';
import type { LevelGameMode } from '../types';

export const GameModeIcon: React.FC<{ mode: LevelGameMode; className?: string }> = ({
  mode,
  className = 'h-9 w-9 shrink-0',
}) => {
  switch (mode) {
    case 'archery':
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <circle cx="26" cy="14" r="10" stroke="#0F6B50" strokeWidth="2.5" />
          <circle cx="26" cy="14" r="5" fill="#0D9488" fillOpacity="0.2" stroke="#0D9488" strokeWidth="2" />
          <circle cx="26" cy="14" r="2" fill="#C68B2C" />
          <path d="M8 21C11 26 16 30 22 32" stroke="#78350F" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M10 30L25 15" stroke="#0F6B50" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'car_race':
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <rect x="11" y="7" width="18" height="26" rx="5" fill="#0F6B50" />
          <rect x="18.5" y="8" width="3" height="24" fill="#C68B2C" />
          <rect x="13" y="13" width="14" height="7" rx="2" fill="#132A24" />
          <rect x="8" y="10" width="3" height="6" rx="1" fill="#132A24" />
          <rect x="29" y="10" width="3" height="6" rx="1" fill="#132A24" />
          <rect x="8" y="24" width="3" height="6" rx="1" fill="#132A24" />
          <rect x="29" y="24" width="3" height="6" rx="1" fill="#132A24" />
        </svg>
      );
    case 'volleyball':
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <circle cx="20" cy="18" r="11" fill="#FFFFFF" stroke="#0F6B50" strokeWidth="2.2" />
          <path d="M12 11C16 14 20 19 21 29" stroke="#0D9488" strokeWidth="2" strokeLinecap="round" />
          <path d="M28 11C23 15 18 18 10 19" stroke="#C68B2C" strokeWidth="2" strokeLinecap="round" />
          <path d="M7 33H33" stroke="#3D524B" strokeWidth="2" strokeDasharray="3 3" strokeLinecap="round" />
        </svg>
      );
    case 'basket':
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <circle cx="20" cy="11" r="5.5" fill="#FFFFFF" stroke="#0D9488" strokeWidth="2" />
          <rect x="8" y="21" width="24" height="4" rx="2" fill="#0F6B50" />
          <path d="M10 25H30L27.5 34H12.5L10 25Z" fill="#D49A3A" stroke="#7C5214" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'balloon_dart':
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <ellipse cx="20" cy="14" rx="8.5" ry="10.5" fill="#0D9488" />
          <path d="M20 24.5V31" stroke="#78716C" strokeWidth="1.6" />
          <rect x="12" y="30" width="16" height="5" rx="2" fill="#C68B2C" />
        </svg>
      );
    case 'fishing':
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <path d="M8 17H32L28 23H12L8 17Z" fill="#854D27" />
          <path d="M20 7V17" stroke="#5C3418" strokeWidth="2" />
          <path d="M21 8L30 15H21V8Z" fill="#0F6B50" />
          <path d="M6 27C10 25 14 29 18 27C22 25 26 29 30 27C32 26 34 27 35 27" stroke="#0D9488" strokeWidth="2" strokeLinecap="round" />
          <circle cx="20" cy="33" r="3" fill="#C68B2C" />
        </svg>
      );
    case 'rocket_sky':
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <path d="M20 6C24 12 25 18 24 27H16C15 18 16 12 20 6Z" fill="#0F6B50" />
          <path d="M16 21L11 27H16V21Z" fill="#C68B2C" />
          <path d="M24 21L29 27H24V21Z" fill="#C68B2C" />
          <circle cx="20" cy="17" r="3" fill="#FAF7F0" />
          <path d="M18 28L20 35L22 28H18Z" fill="#F59E0B" />
        </svg>
      );
    case 'mixed':
    default:
      return (
        <svg viewBox="0 0 40 40" className={className} fill="none" aria-hidden="true">
          <circle cx="20" cy="20" r="13" stroke="#0F6B50" strokeWidth="2.5" />
          <path d="M20 11L23 20L20 29L17 20L20 11Z" fill="#C68B2C" />
          <path d="M11 20L20 17L29 20L20 23L11 20Z" fill="#0D9488" />
        </svg>
      );
  }
};
