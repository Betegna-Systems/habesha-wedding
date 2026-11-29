import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale } from "@/lib/i18n";
import { LegalPage } from "@/components/site/legal-page";

export const metadata = { title: "Privacy" };

/**
 * DRAFT for legal review against Ethiopia's Personal Data Protection Proclamation
 * No. 1321/2024. Written in English only until reviewed; the Amharic version follows.
 */
export default async function PrivacyPage() {
  const l = await rootLocale();
  const t = getTranslator(isLocale(l) ? l : "en");
  return (
    <LegalPage title={t("legal.privacyTitle")} draft={t("legal.draft")}>
      <div lang="en">
        <h2>What we collect</h2>
        <ul>
          <li>Couples: name, email, password (stored only as a secure hash), the wedding details you enter, and photos you upload.</li>
          <li>Guests: what you choose to send — your name, RSVP answer, optional phone number, messages and photos. Guests don&apos;t need an account.</li>
          <li>Guest lists that couples add: names and phone numbers, used only to create personal invitation links for that wedding.</li>
          <li>Payments: the package, amount and the payment provider&apos;s reference. We never see or store card or Telebirr PINs.</li>
        </ul>
        <h2>How we use it</h2>
        <p>Only to run your wedding page, invitations, RSVPs and messages, take payment, prevent abuse, and keep the service secure. We don&apos;t sell personal data or use it for advertising.</p>
        <h2>Who can see what</h2>
        <ul>
          <li>Wedding pages are visible to anyone with the link once published, and are not listed in search engines.</li>
          <li>Guest lists, RSVPs and private cards are visible only to the couple.</li>
          <li>Guest messages and photos appear publicly only after the couple approves them, and only if the guest chose &quot;public&quot;.</li>
          <li>Photos have location and camera data removed when uploaded.</li>
        </ul>
        <h2>Your choices</h2>
        <p>Couples can unpublish their page, remove guests, delete messages and photos at any time. To delete an account and all its data, contact us. Guests can ask the couple, or us, to remove their messages.</p>
        <h2>Where data is stored</h2>
        <p>[To be completed after hosting is chosen and legal advice on data localisation is received.]</p>
        <h2>Contact</h2>
        <p>[Company name, address and data-protection contact.]</p>
      </div>
    </LegalPage>
  );
}
