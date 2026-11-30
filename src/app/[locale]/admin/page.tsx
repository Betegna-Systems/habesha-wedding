import { Suspense } from "react";
import Link from "next/link";
import { locale as rootLocale } from "next/root-params";
import { getTranslator, isLocale, type Locale } from "@/lib/i18n";
import { WEDDING_TIME_ZONE } from "@/lib/dates";
import { requireAdmin } from "@/modules/identity";
import {
  adminAudit,
  adminReports,
  adminStats,
  adminUsers,
  adminWeddings,
} from "@/modules/admin/service";
import {
  formatEtb,
  listOrdersForAdmin,
  listPlans,
} from "@/modules/billing/service";
import { updatePlanAction } from "@/modules/billing/actions";
import {
  OrderReview,
  ReportReview,
  ReviewModeration,
  SampleVendorButtons,
  VendorReview,
} from "@/components/admin/admin-buttons";
import { listReviewsForAdmin } from "@/modules/vendor/reviews";
import { listVendorsForAdmin } from "@/modules/vendor/service";

const tabs = [
  "overview",
  "orders",
  "vendors",
  "reports",
  "users",
  "weddings",
  "plans",
  "audit",
] as const;
type Tab = (typeof tabs)[number];

export default async function AdminPage({
  searchParams,
}: PageProps<"/[locale]/admin">) {
  const l = await rootLocale();
  const locale = isLocale(l) ? l : "en";
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-[var(--radius-card)] bg-white" />
      }
    >
      <Admin locale={locale} searchParams={searchParams} />
    </Suspense>
  );
}

async function Admin({
  locale,
  searchParams,
}: {
  locale: Locale;
  searchParams: PageProps<"/[locale]/admin">["searchParams"];
}) {
  const t = getTranslator(locale);
  const admin = await requireAdmin(locale);
  const sp = await searchParams;
  const tab: Tab = tabs.includes(sp.tab as Tab) ? (sp.tab as Tab) : "overview";
  const fmt = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: WEDDING_TIME_ZONE,
  });
  const th = "px-3 py-2 text-left font-medium";
  const td = "px-3 py-2 align-top";

  let content: React.ReactNode = null;
  if (tab === "overview") {
    const s = await adminStats(admin);
    const cards: Array<[string, string | number, Tab?]> = [
      [t("admin.statUsers"), s.users, "users"],
      [t("admin.statWeddings"), s.weddings, "weddings"],
      [t("admin.statPublished"), s.published],
      [t("admin.statPaid"), s.paid],
      [t("admin.statRevenue"), formatEtb(s.revenue, locale)],
      [t("admin.statAwaiting"), s.awaiting, "orders"],
      [t("admin.statVendors"), s.vendorsPending, "vendors"],
      [t("admin.statReports"), s.reports, "reports"],
    ];
    content = (
      <dl className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {cards.map(([label, value, link]) => (
          <div
            key={label}
            className="rounded-[var(--radius-card)] border border-line bg-white p-5"
          >
            <dt className="text-sm text-muted">
              {link ? (
                <Link href={`?tab=${link}`} className="hover:underline">
                  {label}
                </Link>
              ) : (
                label
              )}
            </dt>
            <dd className="mt-1 font-display text-3xl tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    );
  } else if (tab === "orders") {
    const rows = await listOrdersForAdmin();
    content = (
      <Table
        head={[
          "Created",
          "Account",
          "Wedding / vendor",
          "Package",
          "Amount",
          "Method / ref",
          "Status",
          "",
        ]}
        th={th}
      >
        {rows.map(
          ({ order, planName, email, slug, vendorSlug, vendorName }) => (
            <tr key={order.id}>
              <td className={td}>{fmt.format(order.createdAt)}</td>
              <td className={td}>{email}</td>
              <td className={td}>
                {slug ? (
                  `/w/${slug}`
                ) : (
                  <a
                    href={`/${locale}/vendors/${vendorSlug}`}
                    className="text-burgundy hover:underline"
                  >
                    {vendorName}
                  </a>
                )}
              </td>
              <td className={td}>{planName}</td>
              <td className={`${td} tabular-nums`}>
                {formatEtb(order.amountSantim, locale)}
              </td>
              <td className={`${td} font-mono text-xs`}>
                {order.provider}
                <br />
                {order.manualReference ?? order.txRef}
              </td>
              <td className={td}>{order.status}</td>
              <td className={td}>
                {order.status === "awaiting_verification" ? (
                  <OrderReview
                    orderId={order.id}
                    approveLabel={t("admin.approve")}
                    rejectLabel={t("admin.reject")}
                  />
                ) : null}
              </td>
            </tr>
          ),
        )}
      </Table>
    );
  } else if (tab === "vendors") {
    const rows = await listVendorsForAdmin(admin);
    const reviews = await listReviewsForAdmin(admin);
    content = (
      <>
        <div className="mb-4 flex flex-col gap-3 rounded-[var(--radius-control)] border border-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-2xl text-sm text-muted">
            {t("admin.samplesHint")}
          </p>
          <SampleVendorButtons
            hasSamples={rows.some((r) => r.vendor.isSample === 1)}
            labels={{
              add: t("admin.addSamples"),
              remove: t("admin.removeSamples"),
              confirm: t("admin.samplesConfirm"),
            }}
          />
        </div>
        <Table
          head={[
            "Submitted",
            "Business",
            "Category / cities",
            "Owner",
            "Contact",
            "License / TIN",
            "Photos · quotes",
            "Status",
            "",
          ]}
          th={th}
        >
          {rows.map(({ vendor: v, email, photos, quotes }) => (
            <tr key={v.id}>
              <td className={td}>
                {v.submittedAt ? fmt.format(v.submittedAt) : "—"}
              </td>
              <td className={td}>
                <a
                  href={`/${locale}/vendors/${v.slug}`}
                  target="_blank"
                  rel="noopener"
                  className="font-medium text-burgundy hover:underline"
                >
                  {v.name}
                </a>
                {v.reviewNote ? (
                  <p className="mt-1 max-w-56 text-xs text-muted">
                    “{v.reviewNote}”
                  </p>
                ) : null}
              </td>
              <td className={td}>
                {t(`vendors.cat.${v.category as "decor"}`)}
                <br />
                <span className="text-xs text-muted">
                  {v.cities
                    .map((c) => t(`vendors.city.${c as "addis_ababa"}`))
                    .join(", ")}
                </span>
              </td>
              <td className={td}>{email}</td>
              <td className={`${td} text-xs`}>
                {v.phone}
                {v.telegram ? (
                  <>
                    <br />@{v.telegram}
                  </>
                ) : null}
                {v.instagram ? (
                  <>
                    <br />
                    ig: {v.instagram}
                  </>
                ) : null}
              </td>
              <td className={`${td} font-mono text-xs`}>
                {v.licenseNumber ?? "—"}
                <br />
                {v.tin ?? "—"}
              </td>
              <td className={`${td} tabular-nums`}>
                {photos} · {quotes}
              </td>
              <td className={td}>
                {t(`vendors.status.${v.status}`)}
                {v.isSample ? (
                  <span className="ml-1 rounded-full bg-ivory px-2 py-0.5 text-xs">
                    {t("vendors.sampleBadge")}
                  </span>
                ) : null}
              </td>
              <td className={td}>
                <VendorReview
                  vendorId={v.id}
                  status={v.status}
                  labels={{
                    approve: t("admin.approveVendor"),
                    reject: t("admin.rejectVendor"),
                    suspend: t("admin.suspendVendor"),
                    reasonPrompt: t("admin.reasonPrompt"),
                  }}
                />
              </td>
            </tr>
          ))}
        </Table>
        <h2 className="mb-3 mt-10 text-lg font-semibold">{t("admin.reviews")}</h2>
        <Table head={["Created", "Vendor", "Rating", "Review", "Status", ""]} th={th}>
          {reviews.map(({ review: r, vendorName, vendorSlug }) => (
            <tr key={r.id}>
              <td className={td}>{fmt.format(r.createdAt)}</td>
              <td className={td}>
                <a href={`/${locale}/vendors/${vendorSlug}`} className="text-burgundy hover:underline">
                  {vendorName}
                </a>
              </td>
              <td className={`${td} tabular-nums`}>{r.rating}/5</td>
              <td className={`${td} max-w-md`}>
                <p className="line-clamp-3">{r.body}</p>
                <p className="mt-1 text-xs text-muted">— {r.authorName}</p>
                {r.reportedAt ? (
                  <p className="mt-1 text-xs font-medium text-danger">
                    {t("admin.reportedReview")}
                    {r.reportReason ? `: “${r.reportReason}”` : ""}
                  </p>
                ) : null}
              </td>
              <td className={td}>{r.status}</td>
              <td className={td}>
                <ReviewModeration reviewId={r.id} status={r.status} labels={{ hide: t("admin.hideReview"), show: t("admin.showReview") }} />
              </td>
            </tr>
          ))}
        </Table>
      </>
    );
  } else if (tab === "reports") {
    const rows = await adminReports(admin);
    content = rows.length ? (
      <ul className="space-y-3">
        {rows.map((r) => (
          <li
            key={r.id}
            className="flex flex-wrap items-start justify-between gap-4 rounded-[var(--radius-card)] border border-line bg-white p-4"
          >
            <div className="max-w-2xl">
              <p className="text-xs text-muted">
                {fmt.format(r.createdAt)} · {r.reason} · /w/{r.slug}
              </p>
              <p className="mt-1 whitespace-pre-line">“{r.body}”</p>
              <p className="text-sm text-muted">— {r.senderName}</p>
            </div>
            <ReportReview
              reportId={r.id}
              hideLabel={t("admin.hideMessage")}
              dismissLabel={t("admin.dismiss")}
            />
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-muted">{t("admin.noReports")}</p>
    );
  } else if (tab === "users") {
    const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : "";
    const rows = await adminUsers(admin, q);
    content = (
      <>
        <form className="mb-4">
          <input type="hidden" name="tab" value="users" />
          <input
            name="q"
            defaultValue={q}
            placeholder={t("admin.search")}
            className="h-10 w-72 rounded-md border border-ink/15 bg-white px-3"
          />
        </form>
        <Table head={["Email", "Name", "Role", "Weddings", "Joined"]} th={th}>
          {rows.map((u) => (
            <tr key={u.id}>
              <td className={td}>{u.email}</td>
              <td className={td}>{u.fullName}</td>
              <td className={td}>{u.role}</td>
              <td className={`${td} tabular-nums`}>{u.weddings}</td>
              <td className={td}>{fmt.format(u.createdAt)}</td>
            </tr>
          ))}
        </Table>
      </>
    );
  } else if (tab === "weddings") {
    const rows = await adminWeddings(admin);
    content = (
      <Table
        head={["Created", "Couple", "Owner", "Status", "Paid", ""]}
        th={th}
      >
        {rows.map((w) => {
          const c = w.config as { brideName: string; groomName: string };
          return (
            <tr key={w.id}>
              <td className={td}>{fmt.format(w.createdAt)}</td>
              <td className={td}>
                {c.brideName} &amp; {c.groomName}
              </td>
              <td className={td}>{w.owner}</td>
              <td className={td}>{w.status}</td>
              <td className={td}>{w.paidAt ? "✓" : ""}</td>
              <td className={td}>
                {w.status === "published" ? (
                  <a
                    href={`/w/${w.slug}`}
                    target="_blank"
                    rel="noopener"
                    className="text-burgundy hover:underline"
                  >
                    {t("admin.viewPage")}
                  </a>
                ) : null}
              </td>
            </tr>
          );
        })}
      </Table>
    );
  } else if (tab === "plans") {
    const rows = await listPlans({ includeInactive: true, audience: "all" });
    content = (
      <div className="grid gap-4 md:grid-cols-3">
        {rows.map((p) => (
          <form
            key={p.id}
            action={updatePlanAction}
            className="space-y-3 rounded-[var(--radius-card)] border border-line bg-white p-5"
          >
            <input type="hidden" name="planId" value={p.id} />
            <p className="font-display text-xl">
              {p.nameEn} · <span lang="am">{p.nameAm}</span>
            </p>
            <p className="text-xs uppercase tracking-wide text-muted">
              {p.audience === "vendor"
                ? `${t("admin.vendors")} · ${p.durationDays} d`
                : t("admin.weddings")}
            </p>
            <label className="block text-sm">
              {t("admin.price")}
              <input
                name="priceEtb"
                type="number"
                min={0}
                step="0.01"
                defaultValue={p.priceSantim / 100}
                className="mt-1 h-10 w-full rounded-md border border-ink/15 px-3"
              />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="active"
                defaultChecked={p.active === 1}
                className="accent-burgundy"
              />
              {t("admin.active")}
            </label>
            <button
              type="submit"
              className="h-9 rounded-md bg-ink px-4 text-sm text-white"
            >
              {t("admin.save")}
            </button>
          </form>
        ))}
      </div>
    );
  } else {
    const rows = await adminAudit(admin);
    content = (
      <Table
        head={[
          t("admin.when"),
          t("admin.actor"),
          t("admin.action"),
          t("admin.target"),
        ]}
        th={th}
      >
        {rows.map((a) => (
          <tr key={a.id}>
            <td className={td}>{fmt.format(a.createdAt)}</td>
            <td className={`${td} font-mono text-xs`}>
              {a.actorId?.slice(0, 8) ?? "system"}
            </td>
            <td className={td}>{a.action}</td>
            <td className={`${td} font-mono text-xs`}>
              {a.targetType}:{a.targetId?.slice(0, 8)}
            </td>
          </tr>
        ))}
      </Table>
    );
  }

  return (
    <>
      <nav
        aria-label="Admin"
        className="mb-8 flex flex-wrap gap-1 border-b border-line"
      >
        {tabs.map((k) => (
          <Link
            key={k}
            href={`?tab=${k}`}
            aria-current={tab === k ? "page" : undefined}
            className={`-mb-px border-b-2 px-4 py-2.5 text-[15px] ${tab === k ? "border-burgundy font-medium" : "border-transparent text-muted hover:text-ink"}`}
          >
            {t(`admin.${k}`)}
          </Link>
        ))}
      </nav>
      {content}
    </>
  );
}

function Table({
  head,
  th,
  children,
}: {
  head: string[];
  th: string;
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-white">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="border-b border-line bg-ivory/60 text-muted">
          <tr>
            {head.map((h, i) => (
              <th key={`${h}-${i}`} scope="col" className={th}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}
