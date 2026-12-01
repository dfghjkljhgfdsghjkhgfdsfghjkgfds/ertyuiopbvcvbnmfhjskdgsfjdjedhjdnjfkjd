import { createFileRoute, Link } from "@tanstack/react-router";
import { Map, Home, ShoppingBag, User, Settings, FileText, Shield, HelpCircle } from "lucide-react";
import { useCatalog } from "@/providers/StoreProvider";

export const Route = createFileRoute("/sitemap")({
  head: () => ({
    meta: [
      { title: "Sitemap - Battery Mandu" },
      {
        name: "description",
        content: "Complete site navigation and page directory for Battery Mandu website.",
      },
    ],
  }),
  component: Sitemap,
});

function Sitemap() {
  const { categories } = useCatalog();

  const siteStructure = {
    main: [
      {
        label: "Home",
        href: "/",
        icon: Home,
        description: "Battery Mandu homepage with featured products",
      },
      {
        label: "Shop",
        href: "/shop",
        icon: ShoppingBag,
        description: "Browse all electrical products and lighting",
      },
      {
        label: "Blog",
        href: "/blog",
        icon: ShoppingBag,
        description: "Buying guides and tips on inverters, batteries, solar and lights",
      },
      {
        label: "Cart",
        href: "/cart",
        icon: ShoppingBag,
        description: "Your shopping cart and checkout",
      },
      {
        label: "Authentication",
        href: "/auth",
        icon: User,
        description: "Sign in or create account",
      },
    ],

    legal: [
      {
        label: "Privacy Policy",
        href: "/privacy",
        icon: Shield,
        description: "How we protect your personal information",
      },
      {
        label: "Terms of Service",
        href: "/terms",
        icon: FileText,
        description: "Terms and conditions of use",
      },
      {
        label: "Sitemap",
        href: "/sitemap",
        icon: Map,
        description: "Complete site navigation (this page)",
      },
    ],

    account: [
      {
        label: "Settings",
        href: "/settings",
        icon: Settings,
        description: "Account settings and preferences",
      },
      {
        label: "Pages",
        href: "/pages",
        icon: FileText,
        description: "Additional pages and information",
      },
      {
        label: "Notifications",
        href: "/notifications",
        icon: HelpCircle,
        description: "Your notifications and alerts",
      },
    ],

    admin: [
      {
        label: "Admin Dashboard",
        href: "/admin",
        icon: Settings,
        description: "Admin panel (authorized users only)",
      },
      {
        label: "Admin Login",
        href: "/admin/login",
        icon: User,
        description: "Admin authentication",
      },
    ],
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="bg-primary/5 border-b">
        <div className="mx-auto max-w-6xl px-4 py-12 md:px-6">
          <div className="flex items-center gap-4 mb-4">
            <div className="flex items-center justify-center size-12 rounded-xl bg-primary/10">
              <Map className="size-6 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-foreground">Sitemap</h1>
              <p className="text-muted-foreground mt-1">
                Complete site navigation and page directory
              </p>
            </div>
          </div>
          <p className="text-lg text-muted-foreground max-w-3xl">
            Find all pages and sections of the Battery Mandu website organized by category. Use this
            sitemap to quickly navigate to any part of our site.
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="mx-auto max-w-6xl px-4 py-12 md:px-6">
        <div className="grid gap-12">
          {/* Main Pages */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <Home className="size-5 text-primary" />
              <h2 className="text-2xl font-bold text-foreground">Main Pages</h2>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {siteStructure.main.map((page) => {
                const Icon = page.icon;
                return (
                  <Link
                    key={page.href}
                    to={page.href}
                    className="group flex items-start gap-4 p-6 bg-card rounded-lg border border-border hover:border-primary/20 hover:bg-primary/5 transition-all"
                  >
                    <div className="flex items-center justify-center size-10 rounded-lg bg-primary/10 group-hover:bg-primary/20 transition-colors">
                      <Icon className="size-5 text-primary" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors">
                        {page.label}
                      </h3>
                      <p className="text-sm text-muted-foreground mt-1">{page.description}</p>
                      <span className="text-xs text-primary mt-2 inline-block">{page.href}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Product Categories */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <ShoppingBag className="size-5 text-primary" />
              <h2 className="text-2xl font-bold text-foreground">Product Categories</h2>
            </div>

            <div className="bg-card rounded-lg border border-border p-6">
              <p className="text-muted-foreground mb-6">
                All product categories available on Battery Mandu. Click any category to browse
                products.
              </p>

              <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-4">
                {categories.map((category) => (
                  <Link
                    key={category.slug}
                    to="/shop"
                    search={{ cat: category.slug }}
                    className="group flex items-center gap-3 p-3 rounded-lg hover:bg-primary/5 hover:border-primary/20 border border-transparent transition-all"
                  >
                    <span className="text-2xl">{category.icon}</span>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground group-hover:text-primary transition-colors truncate">
                        {category.label}
                      </p>
                      <p className="text-xs text-muted-foreground">/shop?cat={category.slug}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>

          {/* Account Pages */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <User className="size-5 text-primary" />
              <h2 className="text-2xl font-bold text-foreground">Account & User Pages</h2>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {siteStructure.account.map((page) => {
                const Icon = page.icon;
                return (
                  <Link
                    key={page.href}
                    to={page.href}
                    className="group flex items-start gap-3 p-5 bg-card rounded-lg border border-border hover:border-primary/20 hover:bg-primary/5 transition-all"
                  >
                    <div className="flex items-center justify-center size-8 rounded-lg bg-primary/10 group-hover:bg-primary/20 transition-colors">
                      <Icon className="size-4 text-primary" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors">
                        {page.label}
                      </h3>
                      <p className="text-sm text-muted-foreground mt-1">{page.description}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Legal Pages */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <FileText className="size-5 text-primary" />
              <h2 className="text-2xl font-bold text-foreground">Legal & Information</h2>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {siteStructure.legal.map((page) => {
                const Icon = page.icon;
                return (
                  <Link
                    key={page.href}
                    to={page.href}
                    className="group flex items-start gap-3 p-5 bg-card rounded-lg border border-border hover:border-primary/20 hover:bg-primary/5 transition-all"
                  >
                    <div className="flex items-center justify-center size-8 rounded-lg bg-primary/10 group-hover:bg-primary/20 transition-colors">
                      <Icon className="size-4 text-primary" />
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors">
                        {page.label}
                      </h3>
                      <p className="text-sm text-muted-foreground mt-1">{page.description}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Admin Section */}
          <section>
            <div className="flex items-center gap-3 mb-6">
              <Settings className="size-5 text-primary" />
              <h2 className="text-2xl font-bold text-foreground">Admin Section</h2>
            </div>

            <div className="bg-slate-50 dark:bg-slate-900/50 rounded-lg border border-border p-6">
              <div className="flex items-start gap-3 mb-4">
                <div className="flex items-center justify-center size-8 rounded-lg bg-primary/10">
                  <Settings className="size-4 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground">Admin Dashboard</h3>
                  <p className="text-sm text-muted-foreground">
                    Administrative functions for authorized users only
                  </p>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2 mt-4">
                {siteStructure.admin.map((page) => (
                  <Link
                    key={page.href}
                    to={page.href}
                    className="flex items-center gap-2 p-3 bg-card rounded border text-sm hover:border-primary/20 hover:bg-primary/5 transition-all"
                  >
                    <User className="size-4 text-muted-foreground" />
                    <span className="text-foreground">{page.label}</span>
                    <span className="text-xs text-muted-foreground ml-auto">{page.href}</span>
                  </Link>
                ))}
              </div>
            </div>
          </section>

          {/* Quick Links */}
          <section>
            <h2 className="text-2xl font-bold text-foreground mb-6">Quick Actions</h2>

            <div className="grid gap-4 md:grid-cols-3">
              <Link
                to="/shop"
                className="group p-6 bg-gradient-to-br from-primary/5 to-blue-500/5 rounded-lg border border-primary/20 hover:border-primary/40 transition-all"
              >
                <ShoppingBag className="size-8 text-primary mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Start Shopping</h3>
                <p className="text-sm text-muted-foreground">
                  Browse our complete catalog of electrical products
                </p>
              </Link>

              <Link
                to="/auth"
                className="group p-6 bg-gradient-to-br from-green-500/5 to-emerald-500/5 rounded-lg border border-green-200 dark:border-green-800 hover:border-green-400 transition-all"
              >
                <User className="size-8 text-green-600 mb-3" />
                <h3 className="font-semibold text-foreground mb-2">Create Account</h3>
                <p className="text-sm text-muted-foreground">
                  Sign up for faster checkout and order tracking
                </p>
              </Link>

              <Link
                to="/cart"
                className="group p-6 bg-gradient-to-br from-amber-500/5 to-orange-500/5 rounded-lg border border-amber-200 dark:border-amber-800 hover:border-amber-400 transition-all"
              >
                <ShoppingBag className="size-8 text-amber-600 mb-3" />
                <h3 className="font-semibold text-foreground mb-2">View Cart</h3>
                <p className="text-sm text-muted-foreground">
                  Check your cart and proceed to checkout
                </p>
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
