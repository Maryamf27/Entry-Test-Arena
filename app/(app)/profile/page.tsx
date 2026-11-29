import type { Metadata } from "next";
import { ProfileForm } from "@/components/profile/profile-form";
import { SectionHeading } from "@/components/ui/section";

export const metadata: Metadata = { title: "Profile", description: "View and update your MDCAT Arena profile." };

export default function Page() {
  return (
    <div className="page-medium flex flex-col gap-6">
      <SectionHeading title="Your profile" description="Manage your account details and password." />
      <ProfileForm />
    </div>
  );
}
