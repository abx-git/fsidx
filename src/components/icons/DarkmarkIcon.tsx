/** Listensymbol für Darkmark-Workspace-Ordner (analog Shield / Database). */
export function DarkmarkIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M12 2.5c-3.5 0-6 2.8-6 6.2 0 3.2 2.2 5.8 6 10.3 3.8-4.5 6-7.1 6-10.3C18 5.3 15.5 2.5 12 2.5Z" />
      <circle cx="12" cy="8.5" r="2.25" fill="currentColor" stroke="none" />
    </svg>
  )
}