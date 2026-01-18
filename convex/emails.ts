/* eslint-disable @typescript-eslint/no-explicit-any */
// @ts-nocheck
import { v } from "convex/values";
import { mutation, query, internalMutation, action } from "./_generated/server";
import { api, internal } from "./_generated/api";
import { Resend } from "resend";

// Constants for attachment validation
const MAX_ATTACHMENTS = 5;
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB per file
const MAX_TOTAL_SIZE = 25 * 1024 * 1024; // 25MB total
const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/gif",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
  "text/csv",
];

// Mutation to generate upload URL for file attachments
export const generateUploadUrl = mutation({
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

// Query to get all scheduled emails
export const list = query({
  handler: async (ctx) => {
    const emails = await ctx.db.query("scheduledEmails").collect();
    return emails;
  },
});

// Query to get pending emails that need to be sent
export const getPendingEmails = query({
  handler: async (ctx) => {
    const now = Date.now();
    const emails = await ctx.db
      .query("scheduledEmails")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .filter((q) => q.lte(q.field("scheduledFor"), now))
      .collect();
    return emails;
  },
});

// Mutation to create a new scheduled email
export const create = mutation({
  args: {
    recipient: v.string(),
    subject: v.string(),
    body: v.string(),
    scheduledFor: v.number(),
    attachments: v.optional(v.array(v.object({
      storageId: v.id("_storage"),
      name: v.string(),
      type: v.string(),
      size: v.number(),
    }))),
  },
  handler: async (ctx, args) => {
    // Validate attachments if provided
    if (args.attachments) {
      if (args.attachments.length > MAX_ATTACHMENTS) {
        throw new Error(`Maximum ${MAX_ATTACHMENTS} attachments allowed`);
      }

      let totalSize = 0;
      for (const attachment of args.attachments) {
        if (attachment.size > MAX_FILE_SIZE) {
          throw new Error(`File "${attachment.name}" exceeds maximum size of 10MB`);
        }
        if (!ALLOWED_MIME_TYPES.includes(attachment.type)) {
          throw new Error(`File type "${attachment.type}" is not allowed`);
        }
        totalSize += attachment.size;
      }

      if (totalSize > MAX_TOTAL_SIZE) {
        throw new Error("Total attachment size exceeds 25MB limit");
      }
    }

    const emailId = await ctx.db.insert("scheduledEmails", {
      recipient: args.recipient,
      subject: args.subject,
      body: args.body,
      scheduledFor: args.scheduledFor,
      status: "pending",
      attachments: args.attachments,
    });

    // Schedule the email to be sent
    await ctx.scheduler.runAt(
      args.scheduledFor,
      internal.emails.sendScheduledEmail,
      { emailId }
    );

    return emailId;
  },
});

// Mutation to update an existing scheduled email
export const update = mutation({
  args: {
    id: v.id("scheduledEmails"),
    recipient: v.string(),
    subject: v.string(),
    body: v.string(),
    scheduledFor: v.number(),
  },
  handler: async (ctx, args) => {
    const { id, ...updates } = args;

    // Only allow updating pending emails
    const existing = await ctx.db.get(id);
    if (!existing || existing.status !== "pending") {
      throw new Error("Cannot update email that has already been sent or failed");
    }

    await ctx.db.patch(id, updates);

    // Reschedule the email
    await ctx.scheduler.runAt(
      args.scheduledFor,
      internal.emails.sendScheduledEmail,
      { emailId: id }
    );

    return id;
  },
});

// Mutation to delete a scheduled email
export const remove = mutation({
  args: { id: v.id("scheduledEmails") },
  handler: async (ctx, args) => {
    const existing = await ctx.db.get(args.id);
    if (!existing) {
      throw new Error("Email not found");
    }

    // Only allow deleting pending emails
    if (existing.status !== "pending") {
      throw new Error("Cannot delete email that has already been sent or failed");
    }

    // Delete attachment files from storage
    if (existing.attachments) {
      for (const attachment of existing.attachments) {
        await ctx.storage.delete(attachment.storageId);
      }
    }

    await ctx.db.delete(args.id);
  },
});

// Internal mutation to update email status
export const updateStatus = internalMutation({
  args: {
    id: v.id("scheduledEmails"),
    status: v.union(v.literal("sent"), v.literal("failed")),
    error: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      status: args.status,
      sentAt: Date.now(),
      error: args.error,
    });
  },
});

// Action to send a scheduled email using Resend
export const sendScheduledEmail = action({
  args: { emailId: v.id("scheduledEmails") },
  handler: async (ctx, args) => {
    // Get the email details
    const email = await ctx.runQuery(api.emails.get, { id: args.emailId });

    if (!email) {
      console.error("Email not found:", args.emailId);
      return;
    }

    if (email.status !== "pending") {
      console.log("Email already processed:", args.emailId);
      return;
    }

    try {
      const resendApiKey = process.env.RESEND_API_KEY;

      if (!resendApiKey) {
        throw new Error("RESEND_API_KEY is not configured");
      }

      const resend = new Resend(resendApiKey);

      // Prepare attachments if any
      const attachments: { path: string; filename: string }[] = [];
      if (email.attachments) {
        for (const attachment of email.attachments) {
          const url = await ctx.storage.getUrl(attachment.storageId);
          if (url) {
            attachments.push({
              path: url,
              filename: attachment.name,
            });
          }
        }
      }

      // Send the email
      await resend.emails.send({
        from: "test@mail.vlmontegrande.dev", // Change this to your verified domain
        to: email.recipient,
        subject: email.subject,
        text: email.body,
        ...(attachments.length > 0 && { attachments }),
      });

      // Update status to sent
      await ctx.runMutation(internal.emails.updateStatus, {
        id: args.emailId,
        status: "sent",
      });

      console.log("Email sent successfully:", args.emailId);
    } catch (error) {
      console.error("Failed to send email:", error);

      // Update status to failed
      await ctx.runMutation(internal.emails.updateStatus, {
        id: args.emailId,
        status: "failed",
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  },
});

// Query to get a single email by ID
export const get = query({
  args: { id: v.id("scheduledEmails") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});
