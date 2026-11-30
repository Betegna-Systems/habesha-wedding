import { redirect } from "next/navigation";
import type { Locale, Translate } from "@/lib/i18n";
import type { SessionUser } from "@/modules/identity/service";
import { getMyVendor, listQuotesForVendor } from "@/modules/vendor/service";
import { BusinessTabs } from "./business-tabs";

/** Title + tabs shared by the vendor dashboard pages. Sends users without a listing to create one. */
export async function BusinessShell({
  locale,
  t,
  user,
  current,
  children,
}: {
  locale: Locale;
  t: Translate;
  user: SessionUser;
  current: "profile" | "requests" | "plan" | "calendar" | "reviews";
  children: (mine: NonNullable<Awaited<ReturnType<typeof getMyVendor>>>) => React.ReactNode | Promise<React.ReactNode>;
}) {
  const mine = await getMyVendor(user);
  if (!mine) redirect(`/${locale}/dashboard/business`);
  const newRequests = (await listQuotesForVendor(user)).filter((q) => q.status === "new").length;
  return (
    <>
      <h1 className="font-display text-3xl">{mine.vendor.name}</h1>
      <div className="mt-6">
        <BusinessTabs locale={locale} current={current} t={t} newRequests={newRequests} />
      </div>
      {await children(mine)}
    </>
  );
}
