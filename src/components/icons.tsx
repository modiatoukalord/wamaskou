import type { SVGProps } from "react";

export function CupcakeIcon(props: SVGProps<SVGSVGElement>) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            {...props}
        >
            <path d="M16 16.5c2.33 0 4.2-2.5 4.2-5.5s-1.87-5.5-4.2-5.5-4.2 2.5-4.2 5.5" />
            <path d="M8 16.5c-2.33 0-4.2-2.5-4.2-5.5S5.67 5.5 8 5.5s4.2 2.5 4.2 5.5" />
            <path d="M12 11c-2.33 0-4.2 2.5-4.2 5.5S9.67 22 12 22s4.2-2.5 4.2-5.5" />
            <path d="M12 11V3" />
            <path d="M15 3.5a1.5 1.5 0 0 1-3 0" />
            <path d="M4 16.5h16" />
        </svg>
    )
}
