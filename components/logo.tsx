export function Logo({ light }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
        <rect width="32" height="32" rx="9" fill={light ? "#B7E47A" : "#174D36"} />
        <path d="M11 24V8h6.2a5.3 5.3 0 0 1 0 10.6H11" fill="none" stroke={light ? "#174D36" : "#fff"} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="23" cy="23.5" r="2.6" fill={light ? "#174D36" : "#B7E47A"} />
      </svg>
      <span className={`text-[17px] font-semibold tracking-tight ${light ? "text-white" : "text-ink"}`}>ParkShare <span className={light ? "text-lime" : "text-[#1a7a57]"}>AI</span></span>
    </span>
  );
}
