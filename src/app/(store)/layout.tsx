import { Header } from "@/components/store/Header";
import { Footer } from "@/components/store/Footer";
import { WhatsAppButton } from "@/components/store/WhatsAppButton";
import { getSettings } from "@/lib/settings";

// Contact settings are read per request, so storefront pages cannot be
// statically prerendered at build time.
export const dynamic = "force-dynamic";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  const contactPhone = String(settings["store.contactPhone"] ?? "+9779800000001");
  const contactEmail = String(settings["store.contactEmail"] ?? "hello@aaram.example");

  return (
    <div id="top" className="flex min-h-screen flex-col">
      <div className="scroll-progress" aria-hidden="true" />
      <a
        href="#main"
        className="sr-only z-[60] bg-ink px-4 py-2 text-sm text-paper focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <Header contactPhone={contactPhone} />
      <main id="main" className="flex-1">{children}</main>
      <Footer contactPhone={contactPhone} contactEmail={contactEmail} />
      <WhatsAppButton phone={contactPhone} />
    </div>
  );
}
