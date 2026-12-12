import React from "react";

// Exact SVG replacements for React Icons so the project compiles seamlessly with or without react-icons installed
export function VscSparkleFilled({ className, size = 16 }: { className?: string; size?: number | string }) {
  return (
    <svg
      stroke="currentColor"
      fill="currentColor"
      strokeWidth="0"
      viewBox="0 0 16 16"
      height={size}
      width={size}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M7.48 1.15a.5.5 0 0 1 .94 0l1.24 3.73a.5.5 0 0 0 .32.32l3.73 1.24a.5.5 0 0 1 0 .94l-3.73 1.24a.5.5 0 0 0-.32.32l-1.24 3.73a.5.5 0 0 1-.94 0L6.24 8.94a.5.5 0 0 0-.32-.32L2.19 7.38a.5.5 0 0 1 0-.94l3.73-1.24a.5.5 0 0 0 .32-.32L7.48 1.15z" />
    </svg>
  );
}

export function BsBookmarkStarFill({ className, size = 16 }: { className?: string; size?: number | string }) {
  return (
    <svg
      stroke="currentColor"
      fill="currentColor"
      strokeWidth="0"
      viewBox="0 0 16 16"
      height={size}
      width={size}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        fillRule="evenodd"
        d="M2 15.5V2a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v13.5a.5.5 0 0 1-.74.439L8 13.069l-5.26 2.87A.5.5 0 0 1 2 15.5zm6.5-11a.5.5 0 0 0-.96 0l-.53 1.63H5.34a.5.5 0 0 0-.3.92l1.37.99-.53 1.63a.5.5 0 0 0 .77.56L8 9.24l1.35.99a.5.5 0 0 0 .77-.56l-.53-1.63 1.37-.99a.5.5 0 0 0-.3-.92H8.99l-.53-1.63z"
      />
    </svg>
  );
}

export function FaCloud({ className, size = 16 }: { className?: string; size?: number | string }) {
  return (
    <svg
      stroke="currentColor"
      fill="currentColor"
      strokeWidth="0"
      viewBox="0 0 640 512"
      height={size}
      width={size}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M537.6 226.6c4.1-10.7 6.4-22.4 6.4-34.6 0-53-43-96-96-96-19.7 0-38.1 6-53.3 16.2C367 64.2 315.3 32 256 32c-88.4 0-160 71.6-160 160 0 2.7.1 5.4.2 8.1C42.2 215.9 0 267 0 328c0 75.1 60.9 136 136 136h384c66.3 0 120-53.7 120-120 0-56.4-38.9-103.7-92.4-117.4z" />
    </svg>
  );
}
