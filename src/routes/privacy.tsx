import { createFileRoute } from "@tanstack/react-router";
import { Shield, Eye, Lock, Database, UserCheck, Globe } from "lucide-react";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy - LightMart" },
      {
        name: "description",
        content:
          "Privacy Policy for LightMart - How we collect, use and protect your personal information.",
      },
    ],
  }),
  component: PrivacyPolicy,
});

function PrivacyPolicy() {
  const lastUpdated = "January 2024";

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="bg-primary/5 border-b">
        <div className="mx-auto max-w-4xl px-4 py-12 md:px-6">
          <div className="flex items-center gap-4 mb-4">
            <div className="flex items-center justify-center size-12 rounded-xl bg-primary/10">
              <Shield className="size-6 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-foreground">Privacy Policy</h1>
              <p className="text-muted-foreground mt-1">Last updated: {lastUpdated}</p>
            </div>
          </div>
          <p className="text-lg text-muted-foreground max-w-3xl">
            Your privacy is important to us. This policy explains how LightMart collects, uses, and
            protects your personal information when you use our services.
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="mx-auto max-w-4xl px-4 py-12 md:px-6">
        <div className="prose prose-slate max-w-none">
          {/* Information We Collect */}
          <section className="mb-12">
            <div className="flex items-center gap-3 mb-6">
              <Database className="size-5 text-primary" />
              <h2 className="text-2xl font-bold text-foreground m-0">Information We Collect</h2>
            </div>

            <div className="space-y-6">
              <div className="bg-card rounded-lg p-6 border border-border">
                <h3 className="text-lg font-semibold mb-3 text-foreground">Personal Information</h3>
                <ul className="space-y-2 text-muted-foreground">
                  <li>• Name, email address, phone number</li>
                  <li>• Billing and shipping addresses</li>
                  <li>• Payment information (securely processed)</li>
                  <li>• Account preferences and settings</li>
                </ul>
              </div>

              <div className="bg-card rounded-lg p-6 border border-border">
                <h3 className="text-lg font-semibold mb-3 text-foreground">Usage Information</h3>
                <ul className="space-y-2 text-muted-foreground">
                  <li>• Pages visited and time spent on our website</li>
                  <li>• Products viewed and purchase history</li>
                  <li>• Device information and IP address</li>
                  <li>• Cookies and similar tracking technologies</li>
                </ul>
              </div>
            </div>
          </section>

          {/* How We Use Information */}
          <section className="mb-12">
            <div className="flex items-center gap-3 mb-6">
              <Eye className="size-5 text-primary" />
              <h2 className="text-2xl font-bold text-foreground m-0">
                How We Use Your Information
              </h2>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="bg-card rounded-lg p-6 border border-border">
                <h3 className="text-lg font-semibold mb-3 text-foreground">Service Delivery</h3>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li>• Process and fulfill your orders</li>
                  <li>• Provide customer support</li>
                  <li>• Send order updates and notifications</li>
                </ul>
              </div>

              <div className="bg-card rounded-lg p-6 border border-border">
                <h3 className="text-lg font-semibold mb-3 text-foreground">Improvement</h3>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li>• Analyze website usage patterns</li>
                  <li>• Improve our products and services</li>
                  <li>• Personalize your experience</li>
                </ul>
              </div>

              <div className="bg-card rounded-lg p-6 border border-border">
                <h3 className="text-lg font-semibold mb-3 text-foreground">Marketing</h3>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li>• Send promotional emails (with consent)</li>
                  <li>• Show relevant advertisements</li>
                  <li>• Inform about new products and offers</li>
                </ul>
              </div>

              <div className="bg-card rounded-lg p-6 border border-border">
                <h3 className="text-lg font-semibold mb-3 text-foreground">Legal Compliance</h3>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li>• Comply with legal obligations</li>
                  <li>• Prevent fraud and abuse</li>
                  <li>• Protect our rights and property</li>
                </ul>
              </div>
            </div>
          </section>

          {/* Data Protection */}
          <section className="mb-12">
            <div className="flex items-center gap-3 mb-6">
              <Lock className="size-5 text-primary" />
              <h2 className="text-2xl font-bold text-foreground m-0">How We Protect Your Data</h2>
            </div>

            <div className="bg-gradient-to-r from-primary/5 to-blue-500/5 rounded-lg p-6 border border-primary/20">
              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <h3 className="text-lg font-semibold mb-3 text-foreground">Technical Measures</h3>
                  <ul className="space-y-2 text-muted-foreground">
                    <li>• SSL encryption for data transmission</li>
                    <li>• Secure payment processing</li>
                    <li>• Regular security audits</li>
                    <li>• Access controls and authentication</li>
                  </ul>
                </div>

                <div>
                  <h3 className="text-lg font-semibold mb-3 text-foreground">
                    Organizational Measures
                  </h3>
                  <ul className="space-y-2 text-muted-foreground">
                    <li>• Employee training on data protection</li>
                    <li>• Limited access to personal data</li>
                    <li>• Data retention policies</li>
                    <li>• Incident response procedures</li>
                  </ul>
                </div>
              </div>
            </div>
          </section>

          {/* Your Rights */}
          <section className="mb-12">
            <div className="flex items-center gap-3 mb-6">
              <UserCheck className="size-5 text-primary" />
              <h2 className="text-2xl font-bold text-foreground m-0">Your Rights</h2>
            </div>

            <div className="bg-card rounded-lg p-6 border border-border">
              <p className="text-muted-foreground mb-4">
                You have the following rights regarding your personal information:
              </p>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <h4 className="font-semibold text-foreground mb-2">Access & Portability</h4>
                  <p className="text-sm text-muted-foreground">
                    Request a copy of your personal data and transfer it to another service.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-foreground mb-2">Correction</h4>
                  <p className="text-sm text-muted-foreground">
                    Update or correct inaccurate personal information.
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-foreground mb-2">Deletion</h4>
                  <p className="text-sm text-muted-foreground">
                    Request deletion of your personal data (subject to legal requirements).
                  </p>
                </div>
                <div>
                  <h4 className="font-semibold text-foreground mb-2">Opt-out</h4>
                  <p className="text-sm text-muted-foreground">
                    Unsubscribe from marketing communications at any time.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Cookies */}
          <section className="mb-12">
            <div className="flex items-center gap-3 mb-6">
              <Globe className="size-5 text-primary" />
              <h2 className="text-2xl font-bold text-foreground m-0">Cookies & Tracking</h2>
            </div>

            <div className="space-y-4">
              <p className="text-muted-foreground">
                We use cookies and similar technologies to enhance your browsing experience, analyze
                website traffic, and provide personalized content.
              </p>

              <div className="bg-amber-50 dark:bg-amber-900/20 rounded-lg p-4 border border-amber-200 dark:border-amber-800">
                <h4 className="font-semibold text-amber-900 dark:text-amber-200 mb-2">
                  Cookie Types We Use:
                </h4>
                <ul className="text-sm text-amber-800 dark:text-amber-300 space-y-1">
                  <li>
                    • <strong>Essential:</strong> Required for website functionality
                  </li>
                  <li>
                    • <strong>Analytics:</strong> Help us understand how you use our site
                  </li>
                  <li>
                    • <strong>Marketing:</strong> Used to show relevant advertisements
                  </li>
                  <li>
                    • <strong>Preferences:</strong> Remember your settings and choices
                  </li>
                </ul>
              </div>
            </div>
          </section>

          {/* Contact */}
          <section className="mb-8">
            <h2 className="text-2xl font-bold text-foreground mb-6">Contact Us About Privacy</h2>

            <div className="bg-primary/5 rounded-lg p-6 border border-primary/20">
              <p className="text-muted-foreground mb-4">
                If you have questions about this privacy policy or how we handle your data, please
                contact us:
              </p>
              <div className="space-y-2 text-sm">
                <p>
                  <strong className="text-foreground">Email:</strong> privacy@lightmart.com
                </p>
                <p>
                  <strong className="text-foreground">Phone:</strong> +977-1-234567
                </p>
                <p>
                  <strong className="text-foreground">Address:</strong> Kathmandu, Nepal
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
