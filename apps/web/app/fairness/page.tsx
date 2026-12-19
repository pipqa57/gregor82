import type { Metadata } from "next";

import { FairnessPage } from "@/components/fairness/FairnessPage";

export const metadata: Metadata = {
  title: "Provably Fair",
};

export default function FairnessRoute() {
  return <FairnessPage />;
}
