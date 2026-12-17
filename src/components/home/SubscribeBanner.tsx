import * as React from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Boxes, Check, Mail, ShoppingCart, Store } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/AuthProvider";
import { subscribeEmail } from "@/lib/subscribe-fn";

/**
 * "Get the Best Wholesale Deals" — sits above the site footer.
 * Guests type their business email; it is saved to Admin → Subscribers, then "Get Started" opens the free-account form
 * with that email already filled in (handed over in sessionStorage, never the URL).
 * Signed-in buyers see a button to the offers page instead.
 */

/** sessionStorage key read by the register form on /auth */
export const REGISTER_EMAIL_KEY = "ads:register-email";

export function SubscribeBanner({ className }: { className?: string }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = React.useState("");
  const [done, setDone] = React.useState(false);
  // Signed-in buyers: start with their account email filled in.
  React.useEffect(() => {
    if (user?.email) setEmail((e) => e || user.email);
  }, [user?.email]);

  const [saving, setSaving] = React.useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    // Save to the subscriber list first; never block the visitor if it fails.
    await subscribeEmail({ data: { email: email.trim() } }).catch(() => null);
    setSaving(false);
    // Signed-in buyers already have an account: just confirm the subscription.
    if (user) {
      setDone(true);
      return;
    }
    try {
      sessionStorage.setItem(REGISTER_EMAIL_KEY, email.trim());
    } catch {
      /* storage blocked — the form just starts empty */
    }
    navigate({ to: "/auth", search: { tab: "register" } });
  };

  return (
    <section aria-labelledby="subscribe-title" className={cn("w-full", className)}>
      <div className="relative overflow-hidden bg-gradient-to-br from-[#fffaf5] via-[#fff3e8] to-[#ffe8d4]">
        {/* Soft blob behind the picture */}
        <span
          aria-hidden
          className="absolute -right-24 -top-24 hidden size-[34rem] rounded-full bg-[#ffe1c7]/70 md:block"
        />
        {/* Faint outline icons */}
        <ShoppingCart aria-hidden className="absolute left-[50%] top-[22%] hidden size-14 text-primary/25 lg:block" strokeWidth={1.5} />
        <Boxes aria-hidden className="absolute left-[58%] top-[12%] hidden size-14 text-primary/25 lg:block" strokeWidth={1.5} />
        <Store aria-hidden className="absolute left-[67%] top-[5%] hidden size-14 text-primary/25 lg:block" strokeWidth={1.5} />

        {/* Orange wave along the bottom */}
        <svg
          aria-hidden
          viewBox="0 0 1440 120"
          preserveAspectRatio="none"
          className="absolute inset-x-0 bottom-0 h-12 w-full md:h-20"
        >
          <path d="M0 70 C 240 20, 480 20, 720 60 S 1200 110, 1440 40 L1440 120 L0 120 Z" fill="#ff7a1a" opacity="0.35" />
          <path d="M0 90 C 260 50, 520 60, 760 85 S 1220 115, 1440 70 L1440 120 L0 120 Z" fill="#f56808" />
        </svg>

        <div className="relative mx-auto grid max-w-7xl grid-cols-[1fr_46%] items-center gap-3 px-4 pb-10 pt-6 sm:px-6 md:grid-cols-[1.05fr_1fr] md:gap-6 md:px-12 md:pb-20 md:pt-12 lg:px-16">
          {/* Text + form */}
          <div className="min-w-0 max-w-xl">
            <span aria-hidden className="block h-1 w-10 rounded-full bg-primary md:h-1.5 md:w-16" />
            <h2
              id="subscribe-title"
              className="mt-2.5 text-lg font-extrabold leading-[1.15] tracking-tight text-[#0f1f38] sm:text-2xl md:mt-4 md:text-5xl md:leading-[1.1]"
            >
              Get the Best
              <br />
              <span className="text-primary">Wholesale Deals</span>
            </h2>
            <p className="mt-4 hidden text-lg leading-relaxed text-[#475467] md:block">
              Buy in bulk for your business and save more on all your essential supplies.
            </p>

            {done ? (
              <div className="mt-3 md:mt-6">
                <p className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-green-700 shadow-sm md:px-4 md:py-2 md:text-base">
                  <Check className="size-4" /> You're subscribed to deals
                </p>
                <Link
                  to="/specials"
                  className="mt-2 flex items-center gap-1 text-xs font-bold text-primary hover:underline md:mt-3 md:text-base"
                >
                  Browse offers <ArrowRight className="size-4" />
                </Link>
              </div>
            ) : (
              <>
              {/* Phones: small stacked email box + button */}
              <form onSubmit={submit} className="mt-3 flex w-full max-w-[14rem] flex-col gap-1.5 md:hidden">
                <label htmlFor="subscribe-email-m" className="sr-only">
                  Business email
                </label>
                <input
                  id="subscribe-email-m"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Business email"
                  className="h-9 w-full min-w-0 rounded-full bg-white px-3.5 text-xs text-foreground shadow-sm outline-none placeholder:text-[#667085]"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-4 text-xs font-bold text-white shadow-md transition-colors hover:bg-[var(--primary-hover)]"
                >
                  {user ? "Subscribe" : "Get Started"} <ArrowRight className="size-3.5" />
                </button>
              </form>
              <form
                onSubmit={submit}
                className="mt-6 hidden w-full max-w-lg items-center rounded-2xl bg-white p-1.5 shadow-lg shadow-black/5 md:mt-8 md:flex"
              >
                <label htmlFor="subscribe-email" className="sr-only">
                  Business email
                </label>
                <Mail aria-hidden className="ml-3 size-5 shrink-0 text-[#475467] md:ml-4 md:size-6" strokeWidth={1.6} />
                <input
                  id="subscribe-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your business email"
                  className="h-11 min-w-0 flex-1 bg-transparent px-3 text-sm text-foreground outline-none placeholder:text-[#667085] md:h-12 md:text-base"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="h-11 shrink-0 rounded-xl bg-primary px-4 text-sm font-bold text-white transition-colors hover:bg-[var(--primary-hover)] md:h-12 md:px-8 md:text-base"
                >
                  {user ? "Subscribe" : "Get Started"}
                </button>
              </form>
              </>
            )}
          </div>

          {/* Picture */}
          <img
            src="/images/subcribtion.png"
            alt="Bulk groceries ready for delivery — rice, tomatoes, lettuce, bananas and boxed stock on a pallet"
            loading="lazy"
            width={1536}
            height={1024}
            className="relative w-full object-contain md:-my-6 lg:-my-10"
          />
        </div>
      </div>
    </section>
  );
}
