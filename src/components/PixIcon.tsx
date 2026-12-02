import React from 'react';

interface PixIconProps {
  className?: string;
  size?: number;
  color?: string;
}

/**
 * Ícone vetorial geométrico limpo para PIX (substitui o emoji de raio ⚡).
 */
export const PixIcon: React.FC<PixIconProps> = ({
  className = 'w-4 h-4 shrink-0',
  size,
  color = '#32BCAD',
}) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M15.45 16.52L12.71 13.78C12.32 13.39 11.68 13.39 11.29 13.78L8.54 16.53C7.98 17.09 7.22 17.4 6.42 17.4H5.75L9.22 20.87C10.76 22.41 13.25 22.41 14.78 20.87L18.26 17.39H17.57C16.77 17.4 16.01 17.08 15.45 16.52Z"
      fill={color}
    />
    <path
      d="M8.54 7.47L11.29 10.22C11.68 10.61 12.32 10.61 12.71 10.22L15.45 7.48C16.01 6.92 16.77 6.6 17.57 6.6H18.26L14.78 3.13C13.25 1.59 10.76 1.59 9.22 3.13L5.75 6.6H6.42C7.22 6.6 7.98 6.91 8.54 7.47Z"
      fill={color}
    />
    <path
      d="M20.87 9.22L19.11 7.46H17.57C17 7.46 16.46 7.69 16.06 8.09L13.32 10.83C12.95 11.2 12.48 11.38 12 11.38C11.52 11.38 11.05 11.2 10.68 10.83L7.93 8.08C7.53 7.68 6.99 7.45 6.42 7.45H4.89L3.13 9.22C1.59 10.75 1.59 13.25 3.13 14.78L4.89 16.54H6.42C6.99 16.54 7.53 16.31 7.93 15.91L10.68 13.16C11.41 12.43 12.59 12.43 13.32 13.16L16.06 15.9C16.46 16.3 17 16.53 17.57 16.53H19.11L20.87 14.78C22.41 13.25 22.41 10.75 20.87 9.22Z"
      fill={color}
    />
  </svg>
);
