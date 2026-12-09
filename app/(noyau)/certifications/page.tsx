import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Certifications } from "@/components/noyau/ui/Certifications";
import { CERTS_READY } from "@/content/certifications";

export const metadata: Metadata = { title: "Certifications — Yanis Kacha" };

export default function Page() {
  // section verrouillée tant qu'aucune certification n'est renseignée
  if (!CERTS_READY) redirect("/#certifications");
  return <Certifications />;
}
