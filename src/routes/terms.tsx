import { createFileRoute } from "@tanstack/react-router";
import { FileText, ShoppingCart, Shield, AlertTriangle, Gavel, RefreshCw } from "lucide-react";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service - LightMart" },
      { name: "description", content: "Terms and conditions for using LightMart's services and purchasing products." },
    ],
  }),
  component: TermsOfService,
});

function TermsOfService() {
  const lastUpdated = "January 2024";

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="bg-primary/5 border-b">
        <div className="mx-auto max-w-4xl px-4 py-12 md:px-6">
          <div className="flex items-center gap-4 mb-4">
            <div className="flex items-center justify-center size-12 rounded-xl bg-primary/10">
              <FileText className="size-6 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-foreground">
                Terms of Service
              </h1>
              <p className="text-muted-foreground mt-1">
                Last updated: {lastUpdated}
              </p>
            </div>
          </div>
          <p className="text-lg text-muted-foreground max-w-3xl">
            These terms govern your use of LightMart's website and services. 
            By using our platform, you agree to these terms and conditions.
          </p>
        </div>
      </div>

      {/* Content */}
      <div className="mx-auto max-w-4xl px-4 py-12 md:px-6">
        <div className="prose prose-slate max-w-none">
          
          {/* Agreement */}
          <section className="mb-12">
            <h2 className="text-2xl font-bold text-foreground mb-6">
              Agreement to Terms
            </h2>
            
            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-6 border border-blue-200 dark:border-blue-800">
              <p className="text-blue-900 dark:text-blue-200">
                By accessing and using LightMart's website and services, you accept and agree to be bound by 
                these Terms of Service. If you do not agree to these terms, please do not use our services.
              </p>
            </div>
          </section>

          {/* Use of Services */}
          <section className="mb-12">
            <div className="flex items-center gap-3 mb-6">
              <ShoppingCart className="size-5 text-primary" />
              <h2 className="text-2xl font-bold text-foreground m-0">
                Use of Our Services
              </h2>
            </div>
            
            <div className="space-y-6">
              <div className="bg-card rounded-lg p-6 border border-border">
                <h3 className="text-lg font-semibold mb-3 text-foreground">Permitted Use</h3>
                <ul className="space-y-2 text-muted-foreground">
                  <li>• Browse and purchase electrical products and lighting equipment</li>
                  <li>• Create an account to track orders and manage preferences</li>
                  <li>• Use our customer support services</li>
                  <li>• Leave reviews and ratings for products you've purchased</li>
                </ul>
              </div>

              <div className="bg-card rounded-lg p-6 border border-border">
                <h3 className="text-lg font-semibold mb-3 text-foreground">Prohibited Activities</h3>
                <ul className="space-y-2 text-muted-foreground">
                  <li>• Using our services for illegal purposes</li>
                  <li>• Attempting to hack or disrupt our website</li>
                  <li>• Creating fake accounts or reviews</li>
                  <li>• Violating intellectual property rights</li>
                  <li>• Reselling products without authorization</li>
                </ul>
              </div>
            </div>
          </section>

          {/* Account Terms */}
          <section className="mb-12">
            <div className="flex items-center gap-3 mb-6">
              <Shield className="size-5 text-primary" />
              <h2 className="text-2xl font-bold text-foreground m-0">
                Account Registration
              </h2>
            </div>
            
            <div className="bg-card rounded-lg p-6 border border-border">
              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <h3 className="text-lg font-semibold mb-3 text-foreground">Your Responsibilities</h3>
                  <ul className="space-y-2 text-muted-foreground">
                    <li>• Provide accurate and complete information</li>
                    <li>• Keep your password secure</li>
                    <li>• Update your information as needed</li>
                    <li>• Be responsible for all account activity</li>
                  </ul>
                </div>
                
                <div>
                  <h3 className="text-lg font-semibold mb-3 text-foreground">Our Rights</h3>
                  <ul className="space-y-2 text-muted-foreground">
                    <li>• Verify your identity and information</li>
                    <li>• Suspend accounts for policy violations</li>
                    <li>• Terminate accounts with notice</li>
                    <li>• Refuse service to anyone</li>
                  </ul>
                </div>
              </div>
            </div>
          </section>

          {/* Orders and Payment */}
          <section className="mb-12">
            <h2 className="text-2xl font-bold text-foreground mb-6">
              Orders & Payment
            </h2>
            
            <div className="grid gap-6 md:grid-cols-2">
              <div className="bg-card rounded-lg p-6 border border-border">
                <h3 className="text-lg font-semibold mb-3 text-foreground">Order Process</h3>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li>• All orders are subject to acceptance</li>
                  <li>• Prices may change without notice</li>
                  <li>• We may limit order quantities</li>
                  <li>• Orders are processed in 1-2 business days</li>
                </ul>
              </div>

              <div className="bg-card rounded-lg p-6 border border-border">
                <h3 className="text-lg font-semibold mb-3 text-foreground">Payment Terms</h3>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li>• Payment required before shipping</li>
                  <li>• We accept major credit/debit cards</li>
                  <li>• Digital wallets and bank transfers accepted</li>
                  <li>• All prices include applicable taxes</li>
                </ul>
              </div>
            </div>
          </section>

          {/* Shipping & Returns */}
          <section className="mb-12">
            <div className="flex items-center gap-3 mb-6">
              <RefreshCw className="size-5 text-primary" />
              <h2 className="text-2xl font-bold text-foreground m-0">
                Shipping & Returns
              </h2>
            </div>
            
            <div className="space-y-6">
              <div className="bg-card rounded-lg p-6 border border-border">
                <h3 className="text-lg font-semibold mb-3 text-foreground">Shipping Policy</h3>
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <h4 className="font-semibold text-foreground mb-2">Delivery Areas</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• Kathmandu Valley: 1-2 days</li>
                      <li>• Major cities: 3-5 days</li>
                      <li>• Remote areas: 5-7 days</li>
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold text-foreground mb-2">Shipping Costs</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• Free shipping over Rs. 5,000</li>
                      <li>• Standard rates apply below threshold</li>
                      <li>• Express delivery available</li>
                    </ul>
                  </div>
                </div>
              </div>

              <div className="bg-card rounded-lg p-6 border border-border">
                <h3 className="text-lg font-semibold mb-3 text-foreground">Return Policy</h3>
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <h4 className="font-semibold text-foreground mb-2">Return Conditions</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• 15-day return window</li>
                      <li>• Items must be unused and original packaging</li>
                      <li>• Some items are non-returnable</li>
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold text-foreground mb-2">Process</h4>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      <li>• Contact customer service first</li>
                      <li>• Get return authorization</li>
                      <li>• Refund processed within 5-7 days</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Warranties */}
          <section className="mb-12">
            <h2 className="text-2xl font-bold text-foreground mb-6">
              Warranties & Disclaimers
            </h2>
            
            <div className="space-y-4">
              <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-6 border border-green-200 dark:border-green-800">
                <h3 className="text-lg font-semibold mb-3 text-green-900 dark:text-green-200">
                  Product Warranties
                </h3>
                <ul className="space-y-2 text-green-800 dark:text-green-300">
                  <li>• All products come with manufacturer warranties</li>
                  <li>• Warranty terms vary by product and brand</li>
                  <li>• We facilitate warranty claims with manufacturers</li>
                  <li>• Extended warranties available for select items</li>
                </ul>
              </div>

              <div className="bg-amber-50 dark:bg-amber-900/20 rounded-lg p-6 border border-amber-200 dark:border-amber-800">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="size-5 text-amber-600 dark:text-amber-400 mt-1" />
                  <div>
                    <h3 className="text-lg font-semibold mb-3 text-amber-900 dark:text-amber-200">
                      Service Disclaimers
                    </h3>
                    <p className="text-amber-800 dark:text-amber-300 text-sm">
                      Our services are provided "as is" without warranties of any kind. We make no guarantees 
                      about website availability, accuracy of product information, or suitability for specific purposes.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Limitation of Liability */}
          <section className="mb-12">
            <div className="flex items-center gap-3 mb-6">
              <Gavel className="size-5 text-primary" />
              <h2 className="text-2xl font-bold text-foreground m-0">
                Limitation of Liability
              </h2>
            </div>
            
            <div className="bg-card rounded-lg p-6 border border-border">
              <p className="text-muted-foreground mb-4">
                To the maximum extent permitted by law, LightMart's liability is limited to:
              </p>
              <ul className="space-y-2 text-muted-foreground">
                <li>• The purchase price of the product in question</li>
                <li>• Direct damages only (no indirect, consequential, or punitive damages)</li>
                <li>• Claims made within one year of the incident</li>
              </ul>
            </div>
          </section>

          {/* Changes to Terms */}
          <section className="mb-8">
            <h2 className="text-2xl font-bold text-foreground mb-6">
              Changes to These Terms
            </h2>
            
            <div className="bg-card rounded-lg p-6 border border-border">
              <p className="text-muted-foreground mb-4">
                We may update these terms from time to time. When we do:
              </p>
              <ul className="space-y-2 text-muted-foreground">
                <li>• We'll update the "last modified" date</li>
                <li>• Major changes will be communicated via email</li>
                <li>• Continued use constitutes acceptance of new terms</li>
                <li>• You can always find the current version on this page</li>
              </ul>
            </div>
          </section>

          {/* Contact */}
          <section className="mb-8">
            <h2 className="text-2xl font-bold text-foreground mb-6">
              Questions About These Terms
            </h2>
            
            <div className="bg-primary/5 rounded-lg p-6 border border-primary/20">
              <p className="text-muted-foreground mb-4">
                If you have questions about these terms of service, please contact us:
              </p>
              <div className="space-y-2 text-sm">
                <p><strong className="text-foreground">Email:</strong> legal@lightmart.com</p>
                <p><strong className="text-foreground">Phone:</strong> +977-1-234567</p>
                <p><strong className="text-foreground">Address:</strong> LightMart, Kathmandu, Nepal</p>
                <p><strong className="text-foreground">Business Hours:</strong> Mon-Sat 9AM-7PM</p>
              </div>
            </div>
          </section>

        </div>
      </div>
    </div>
  );
}