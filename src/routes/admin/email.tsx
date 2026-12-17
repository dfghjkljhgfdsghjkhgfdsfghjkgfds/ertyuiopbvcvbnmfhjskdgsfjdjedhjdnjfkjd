/**
 * ADMIN — EMAIL
 * Shows whether outgoing email (Gmail SMTP) is set up and sends a test email.
 */

import * as React from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, Loader2, Mail, Send, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { AdminPageHeader } from "@/components/admin/shared/AdminPageHeader";
import { AdminErrorState, AdminPageSkeleton } from "@/components/admin/shared/AdminStates";
import { getAdminSessionFn } from "@/lib/admin/session";
import { adminEmailStatus, adminSendTestEmail } from "@/lib/admin/email-fn";

export const Route = createFileRoute("/admin/email")({
  head: () => ({ meta: [{ title: "Email — ADS Wholesaler Admin" }] }),
  component: EmailAdmin,
});

const SENDS = [
  "Order confirmation to the customer, and a new-order alert to you",
  "Order status updates (confirmed, shipped, delivered, cancelled…)",
  "Password reset links",
  "New contact form alerts to you",
  "Thank-you / welcome email to new subscribers",
];

function EmailAdmin() {
  const { data: session } = useQuery({
    queryKey: ["admin", "session-email"],
    queryFn: () => getAdminSessionFn(),
  });
  const admin = session?.admin;
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["admin", "email-status"],
    queryFn: () => adminEmailStatus(),
  });
  const [to, setTo] = React.useState("");
  React.useEffect(() => {
    if (!to && admin?.email) setTo(admin.email);
  }, [admin?.email, to]);

  const test = useMutation({
    mutationFn: () => adminSendTestEmail({ data: { to } }),
    onSuccess: (r) => (r.ok ? toast.success(`Test email sent to ${to}`) : toast.error(r.error)),
    onError: () => toast.error("Could not send the test email."),
  });

  if (isError) return <AdminErrorState onRetry={() => refetch()} />;
  if (isLoading || !data) return <AdminPageSkeleton />;

  return (
    <>
      <AdminPageHeader title="Email" description="Emails the store sends automatically through Gmail." />

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-card p-5">
          {data.configured ? (
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-green-600" />
              <div>
                <p className="font-semibold">Email is set up</p>
                <p className="text-sm text-muted-foreground">
                  Sending from <b>{data.sender}</b>. Store alerts go to <b>{data.notifyInbox}</b>.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3">
              <TriangleAlert className="mt-0.5 size-5 shrink-0 text-amber-600" />
              <div className="text-sm">
                <p className="font-semibold text-foreground">Email is not set up — nothing is being sent</p>
                <ol className="mt-2 list-decimal space-y-1 pl-4 text-muted-foreground">
                  <li>Use a Gmail account for the store and turn on 2-Step Verification.</li>
                  <li>
                    Google Account → Security → <b>App passwords</b> → create one (16 letters).
                  </li>
                  <li>
                    Add to the <code>.env</code> file:
                    <pre className="mt-1 overflow-x-auto rounded-md bg-muted p-2 text-xs text-foreground">
                      {"SMTP_USER=yourstore@gmail.com\nSMTP_PASS=your16letterapppassword\nORDER_NOTIFY_EMAIL=where-alerts-go@gmail.com"}
                    </pre>
                  </li>
                  <li>Restart the server, then send a test email here.</li>
                </ol>
              </div>
            </div>
          )}

          <form
            className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4"
            onSubmit={(e) => {
              e.preventDefault();
              test.mutate();
            }}
          >
            <label className="sr-only" htmlFor="test-to">
              Send test email to
            </label>
            <input
              id="test-to"
              type="email"
              required
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="you@example.com"
              className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm"
            />
            <button
              type="submit"
              disabled={!data.configured || test.isPending}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-40"
            >
              {test.isPending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              Send test email
            </button>
          </form>
        </section>

        <section className="rounded-xl border border-border bg-card p-5">
          <p className="mb-3 flex items-center gap-2 font-semibold">
            <Mail className="size-4" /> What gets emailed
          </p>
          <ul className="space-y-2 text-sm text-muted-foreground">
            {SENDS.map((s) => (
              <li key={s} className="flex gap-2">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary/70" /> {s}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
