import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale } from "@/lib/i18n";
import { LegalPage } from "@/components/site/legal-page";

export const metadata = { title: "Terms" };

/** DRAFT for legal review. English only until reviewed. */
export default async function TermsPage() {
  const l = await rootLocale();
  const t = getTranslator(isLocale(l) ? l : "en");
  return (
    <LegalPage title={t("legal.termsTitle")} draft={t("legal.draft")}>
      <div lang="en">
        <h2>The service</h2>
        <p>We provide tools to create a wedding invitation page, invite guests, collect RSVPs and receive messages. Packages are a one-time payment per wedding.</p>
        <h2>Your content</h2>
        <p>You keep ownership of what you upload. You confirm you have the right to use any photo you upload and that it doesn&apos;t harm or embarrass others. You give us permission to store and display it as needed to run your page.</p>
        <h2>Guests&apos; messages</h2>
        <p>Couples decide which messages appear on their page. Anyone can report a message; we may remove content that breaks these terms or the law.</p>
        <h2>Payments and refunds</h2>
        <p>[Refund policy to be decided.] Payments are confirmed with the payment provider before a package is activated.</p>
        <h2>Not allowed</h2>
        <ul>
          <li>Harassment, hate, sexual content, or sharing someone&apos;s private information.</li>
          <li>Spam, or using personal invitation links to collect data.</li>
          <li>Attempts to break or overload the service.</li>
        </ul>
        <h2>Contact</h2>
        <p>[Company name and contact details.]</p>
      </div>
    </LegalPage>
  );
}
