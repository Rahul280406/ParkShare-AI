import type { Metadata } from "next";
import { ActionDialog } from "@/components/action-dialog";
import { ProfileForm } from "@/components/profile-form";
import { Badge, Card, PageHeader } from "@/components/ui/display";
import { requirePage } from "@/lib/auth";

export const metadata: Metadata = { title: "Owner profile" };
const STATE = { unverified: ["Not verified", "neutral"], pending: ["Under review", "amber"], verified: ["Verified", "green"], rejected: ["Not approved", "red"] } as const;

export default async function Page() {
  const user = await requirePage("owner");
  const [label, tone] = STATE[user.verification_status];
  return (
    <><PageHeader title="Owner profile" /><div className="grid items-start gap-5 xl:grid-cols-[1fr_340px]"><ProfileForm profile={user} />
      <Card className="p-5"><div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">Verification</h2><Badge tone={tone}>{label}</Badge></div>
        <p className="mt-2 text-[15px] text-soft">{user.verification_status === "verified" ? "Your listings show the verified owner badge." : user.verification_status === "pending" ? "An administrator is reviewing your request. You will get a notification." : "Describe how you are connected to the property. An administrator checks it before you get the badge."}</p>
        {["unverified", "rejected"].includes(user.verification_status) && <div className="mt-4"><ActionDialog trigger="Request verification" variant="primary" title="Request verification" description="Say which property it is and whether you own, rent or manage it. Do not paste ID numbers." confirm="Send request" url="/api/profile/verification" reasonLabel="Your connection to the property" reasonKey="note" reasonRequired success="Request sent" /></div>}</Card></div></>
  );
}
