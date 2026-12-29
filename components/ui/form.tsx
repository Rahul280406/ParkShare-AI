"use client";
import * as React from "react";
import { ChevronDown, CircleAlert } from "lucide-react";
import { Switch as RadixSwitch } from "radix-ui";
import { cn } from "@/lib/format";
import { TIME_OPTIONS, clock12 } from "@/lib/time";

const control = "w-full rounded-[10px] border border-line bg-surface px-3.5 text-[15px] text-ink transition-colors placeholder:text-muted hover:border-[#c6d1c9] focus:border-leaf focus:outline-2 focus:outline-offset-0 focus:outline-leaf/25 aria-invalid:border-danger disabled:bg-canvas disabled:text-muted";

export function Input({ className, ...p }: React.ComponentProps<"input">) { return <input className={cn(control, "h-11", className)} {...p} />; }
export function Textarea({ className, ...p }: React.ComponentProps<"textarea">) { return <textarea className={cn(control, "min-h-24 py-2.5", className)} {...p} />; }
export function Select({ className, children, ...p }: React.ComponentProps<"select">) {
  return (
    <span className="relative block">
      <select className={cn(control, "h-11 appearance-none pr-9", className)} {...p}>{children}</select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
    </span>
  );
}
export function TimeSelect({ from = "00:00", to = "24:00", ...p }: React.ComponentProps<"select"> & { from?: string; to?: string }) {
  return <Select {...p}>{TIME_OPTIONS.filter((t) => t >= from && t <= to).map((t) => <option key={t} value={t}>{clock12(t)}</option>)}</Select>;
}

/** Label, control, hint and error, wired together for screen readers. */
export function Field({ label, hint, error, optional, className, children }: {
  label: string; hint?: React.ReactNode; error?: string; optional?: boolean; className?: string;
  children: React.ReactElement<{ id?: string; "aria-invalid"?: boolean; "aria-describedby"?: string }>;
}) {
  const auto = React.useId();
  const id = children.props.id ?? auto;
  const note = error || hint ? `${id}-note` : undefined;
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}{optional && <span className="font-normal text-soft"> (optional)</span>}</label>
      {React.cloneElement(children, { id, "aria-invalid": error ? true : undefined, "aria-describedby": note })}
      {error ? <p id={note} className="mt-1.5 flex items-start gap-1.5 text-sm text-danger"><CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />{error}</p>
        : hint ? <p id={note} className="mt-1.5 text-sm text-soft">{hint}</p> : null}
    </div>
  );
}

export function Switch({ label, description, checked, onChange, disabled }: { label: string; description?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const id = React.useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <label htmlFor={id} className="cursor-pointer"><span className="block text-[15px] font-medium">{label}</span>{description && <span className="block text-sm text-soft">{description}</span>}</label>
      <RadixSwitch.Root id={id} checked={checked} onCheckedChange={onChange} disabled={disabled}
        className="mt-0.5 h-6 w-11 shrink-0 rounded-full bg-[#c3ccc6] p-0.5 transition-colors data-[state=checked]:bg-forest">
        <RadixSwitch.Thumb className="block size-5 rounded-full bg-white shadow-sm transition-transform data-[state=checked]:translate-x-5" />
      </RadixSwitch.Root>
    </div>
  );
}

/** A group of on/off chips. `single` makes it behave like radio buttons. */
export function Chips<T extends string>({ label, options, value, onChange, single, error, hideLabel }: {
  label: string; options: Record<T, string>; value: readonly T[]; onChange: (v: T[]) => void; single?: boolean; error?: string; hideLabel?: boolean;
}) {
  const name = React.useId();
  return (
    <fieldset>
      <legend className={cn("mb-2 text-sm font-medium", hideLabel && "sr-only")}>{label}</legend>
      <div className="flex flex-wrap gap-2">
        {(Object.entries(options) as [T, string][]).map(([key, text]) => (
          <label key={key} className="inline-flex h-10 cursor-pointer items-center rounded-[10px] border border-line bg-surface px-3.5 text-sm transition-colors select-none hover:border-[#c6d1c9] has-checked:border-forest has-checked:bg-mint has-checked:font-medium has-checked:text-forest has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-leaf">
            <input type={single ? "radio" : "checkbox"} name={name} className="sr-only" checked={value.includes(key)}
              onChange={() => onChange(single ? [key] : value.includes(key) ? value.filter((v) => v !== key) : [...value, key])} />
            {text}
          </label>
        ))}
      </div>
      {error && <p className="mt-1.5 text-sm text-danger">{error}</p>}
    </fieldset>
  );
}

export function RatingInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">Your rating</legend>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="cursor-pointer rounded-md p-0.5 has-focus-visible:outline-2 has-focus-visible:outline-leaf">
            <input type="radio" name="rating" className="sr-only" checked={value === n} onChange={() => onChange(n)} />
            <svg viewBox="0 0 24 24" className={cn("size-9 transition-colors", n <= value ? "fill-[#e2a52b]" : "fill-[#dfe5e0] hover:fill-[#ecd9a8]")} aria-hidden><path d="m12 2.6 2.9 6 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 9.5l6.5-.9z" /></svg>
            <span className="sr-only">{n} out of 5</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
