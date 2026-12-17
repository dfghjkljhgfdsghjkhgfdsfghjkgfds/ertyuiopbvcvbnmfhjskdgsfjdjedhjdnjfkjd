/**
 * Public "Get the Best Wholesale Deals" sign-up. Saves the email to Admin → Subscribers.
 */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const subscribeEmail = createServerFn({ method: "POST" })
  .validator(z.object({ email: z.string().trim().email().max(200), website: z.string().max(200).optional() }))
  .handler(async ({ data }) => {
    if (data.website) return { ok: true }; // honeypot
    const { saveSubscriber } = await import("./subscribers.server");
    return saveSubscriber(data.email);
  });
