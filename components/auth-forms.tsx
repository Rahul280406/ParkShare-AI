"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Car, House, MailCheck } from "lucide-react";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/display";
import { Field, Input } from "@/components/ui/form";
import { api, ApiError, messageOf, safeNext } from "@/lib/client";
import { cn } from "@/lib/format";
import { loginSchema, registerSchema } from "@/lib/validation";

const HOME = { driver: "/driver", owner: "/owner", admin: "/admin" } as const;
const Problem = ({ text }: { text?: string }) => (text ? <p role="alert" className="rounded-lg bg-[#f9e6e3] px-3.5 py-2.5 text-sm text-danger">{text}</p> : null);

export function LoginForm({ next, demoPassword }: { next?: string; demoPassword?: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const form = useForm<z.input<typeof loginSchema>>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });
  const { errors, isSubmitting } = form.formState;
  const submit = form.handleSubmit(async (values) => {
    setError("");
    try {
      const { role } = await api<{ role: keyof typeof HOME }>("/api/auth/login", { body: values });
      router.push(safeNext(next) ?? HOME[role]);
      router.refresh();
    } catch (e) { setError(messageOf(e)); }
  });
  return (
    <>
      <Card className="p-6 sm:p-7">
        <form onSubmit={submit} noValidate className="space-y-4.5">
          <Problem text={error} />
          <Field label="Email" error={errors.email?.message}><Input type="email" autoComplete="email" {...form.register("email")} /></Field>
          <Field label="Password" error={errors.password?.message}><Input type="password" autoComplete="current-password" {...form.register("password")} /></Field>
          <Button type="submit" className="w-full" loading={isSubmitting}>Log in</Button>
        </form>
        <p className="mt-5 text-center text-[15px] text-soft">New here? <Link href={`/register${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-medium text-forest hover:underline">Create an account</Link></p>
      </Card>
      {demoPassword && (
        <Card className="mt-4 p-5">
          <p className="font-medium">Demo accounts</p>
          <p className="mt-0.5 text-sm text-soft">Fill the form with one of these. The password is {demoPassword}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(["driver", "owner", "admin"] as const).map((r) => <Button key={r} variant="outline" size="sm" onClick={() => { form.setValue("email", `${r}@parkshare.test`); form.setValue("password", demoPassword); }}>{{ driver: "Driver", owner: "Owner", admin: "Administrator" }[r]}</Button>)}
          </div>
        </Card>
      )}
    </>
  );
}

export function RegisterForm({ role: initialRole, next }: { role: "driver" | "owner"; next?: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");
  const form = useForm<z.input<typeof registerSchema>>({ resolver: zodResolver(registerSchema), defaultValues: { fullName: "", email: "", password: "", role: initialRole } });
  const { errors, isSubmitting } = form.formState;
  const submit = form.handleSubmit(async (values) => {
    setError("");
    try {
      const { signedIn, role } = await api<{ signedIn: boolean; role: "driver" | "owner" }>("/api/auth/register", { body: values });
      if (!signedIn) { setSentTo(values.email); return; }
      router.push((role === "driver" && safeNext(next)) || HOME[role]);
      router.refresh();
    } catch (e) {
      if (e instanceof ApiError) for (const [k, m] of Object.entries(e.fields)) form.setError(k as "email", { message: m });
      setError(messageOf(e));
    }
  });
  if (sentTo) return <Card className="p-7 text-center"><MailCheck className="mx-auto size-8 text-leaf" aria-hidden /><h2 className="mt-3 text-lg font-semibold">Check your email</h2><p className="mt-1 text-soft">Open the link we sent to {sentTo}, then log in.</p></Card>;
  return (
    <Card className="p-6 sm:p-7">
      <form onSubmit={submit} noValidate className="space-y-4.5">
        <Problem text={error} />
        <fieldset><legend className="mb-2 text-sm font-medium">I want to</legend>
          <div className="grid grid-cols-2 gap-3">
            {([["driver", "Find parking", Car], ["owner", "Share a space", House]] as const).map(([value, label, Icon]) => (
              <label key={value} className={cn("flex cursor-pointer flex-col gap-2 rounded-xl border border-line p-4 transition-colors hover:border-[#c6d1c9] has-checked:border-forest has-checked:bg-mint has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-leaf")}>
                <input type="radio" value={value} className="sr-only" {...form.register("role")} /><Icon className="size-5 text-forest" aria-hidden /><span className="font-medium">{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Full name" error={errors.fullName?.message}><Input autoComplete="name" {...form.register("fullName")} /></Field>
        <Field label="Email" error={errors.email?.message}><Input type="email" autoComplete="email" {...form.register("email")} /></Field>
        <Field label="Password" error={errors.password?.message} hint="At least 8 characters with a letter and a number."><Input type="password" autoComplete="new-password" {...form.register("password")} /></Field>
        <Button type="submit" className="w-full" loading={isSubmitting}>Create account</Button>
      </form>
      <p className="mt-5 text-center text-[15px] text-soft">Already a member? <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-medium text-forest hover:underline">Log in</Link></p>
    </Card>
  );
}
