import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  scheduledEmails: defineTable({
    recipient: v.string(),
    subject: v.string(),
    body: v.string(),
    scheduledFor: v.number(), // timestamp
    status: v.union(
      v.literal("pending"),
      v.literal("sent"),
      v.literal("failed")
    ),
    sentAt: v.optional(v.number()),
    error: v.optional(v.string()),
    attachments: v.optional(v.array(v.object({
      storageId: v.id("_storage"),
      name: v.string(),
      type: v.string(),
      size: v.number(),
    }))),
  }).index("by_status", ["status"])
    .index("by_scheduled_time", ["scheduledFor"]),
});
