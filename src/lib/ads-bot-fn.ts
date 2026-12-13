/**
 * ADS ASSISTANT server function — safe to import from client code.
 * The implementation is lazy-imported so it never reaches the browser bundle.
 */

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const askAdsBot = createServerFn({ method: "POST" })
  .validator(
    z.object({
      messages: z
        .array(
          z.object({
            role: z.enum(["user", "assistant"]),
            content: z.string().trim().min(1).max(1000),
          }),
        )
        .min(1)
        .max(30),
    }),
  )
  .handler(async ({ data }): Promise<{ reply: string }> => {
    const { answerCustomer } = await import("./ads-bot.server");
    return { reply: await answerCustomer(data.messages) };
  });
