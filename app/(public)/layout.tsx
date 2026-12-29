import { getProfile, HOME } from "@/lib/auth";
import { Footer } from "@/components/shell/footer";
import { PublicHeader } from "@/components/shell/public-header";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  return (
    <div className="flex min-h-dvh flex-col">
      <PublicHeader home={profile ? HOME[profile.role] : null} />
      <main id="main" className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
