import type { Metadata } from "next";

import { ProfilePage } from "@/components/profile/ProfilePage";

export const metadata: Metadata = {
  title: "Профиль и аналитика",
};

export default function ProfileRoute() {
  return <ProfilePage />;
}
