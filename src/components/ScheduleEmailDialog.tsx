import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { format } from "date-fns";
import { toast } from "sonner";
import { useEffect, useState, useCallback, useRef } from "react";
import { useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Id } from "../../convex/_generated/dataModel";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { Paperclip, X, Upload, FileText, Image, FileSpreadsheet } from "lucide-react";

// Attachment validation constants (must match backend)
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

interface UploadedAttachment {
  storageId: Id<"_storage">;
  name: string;
  type: string;
  size: number;
}

interface PendingAttachment {
  file: File;
  progress: number;
  error?: string;
}

const emailSchema = z.object({
  recipient: z.string().email("Invalid email address"),
  subject: z.string().min(1, "Subject is required"),
  body: z.string().min(1, "Email body is required"),
  scheduledDate: z.string().min(1, "Date is required"),
  scheduledTime: z.string().min(1, "Time is required"),
});

type EmailFormData = z.infer<typeof emailSchema>;

interface ScheduleEmailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: {
    recipient: string;
    subject: string;
    body: string;
    scheduledFor: number;
    attachments?: UploadedAttachment[];
  }) => void;
  initialDate?: Date;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function getFileIcon(type: string) {
  if (type.startsWith("image/")) return Image;
  if (type.includes("spreadsheet") || type.includes("excel") || type === "text/csv") return FileSpreadsheet;
  return FileText;
}

export function ScheduleEmailDialog({
  open,
  onOpenChange,
  onSubmit,
  initialDate,
}: ScheduleEmailDialogProps) {
  const defaultDate = initialDate || new Date();
  const defaultTime = format(defaultDate, "HH:mm");

  // Attachment state
  const [attachments, setAttachments] = useState<UploadedAttachment[]>([]);
  const [pendingUploads, setPendingUploads] = useState<Map<string, PendingAttachment>>(new Map());
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const generateUploadUrl = useMutation(api.emails.generateUploadUrl);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm<EmailFormData>({
    resolver: zodResolver(emailSchema),
    defaultValues: {
      recipient: "",
      subject: "",
      body: "",
      scheduledDate: format(defaultDate, "yyyy-MM-dd"),
      scheduledTime: defaultTime,
    },
  });

  // Reset form and attachments when dialog opens or initialDate changes
  useEffect(() => {
    if (open) {
      const dateToUse = initialDate || new Date();
      reset({
        recipient: "",
        subject: "",
        body: "",
        scheduledDate: format(dateToUse, "yyyy-MM-dd"),
        scheduledTime: format(dateToUse, "HH:mm"),
      });
      setAttachments([]);
      setPendingUploads(new Map());
    }
  }, [open, initialDate, reset]);

  // Calculate current total size
  const currentTotalSize = attachments.reduce((sum, a) => sum + a.size, 0);

  // Validate a file before upload
  const validateFile = useCallback((file: File): string | null => {
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return `File type "${file.type || "unknown"}" is not allowed`;
    }
    if (file.size > MAX_FILE_SIZE) {
      return `File exceeds maximum size of 10MB`;
    }
    if (attachments.length >= MAX_ATTACHMENTS) {
      return `Maximum ${MAX_ATTACHMENTS} attachments allowed`;
    }
    if (currentTotalSize + file.size > MAX_TOTAL_SIZE) {
      return `Total attachment size would exceed 25MB limit`;
    }
    return null;
  }, [attachments.length, currentTotalSize]);

  // Upload a single file
  const uploadFile = useCallback(async (file: File) => {
    const fileKey = `${file.name}-${file.size}-${Date.now()}`;

    // Add to pending uploads
    setPendingUploads(prev => new Map(prev).set(fileKey, { file, progress: 0 }));

    try {
      // Get upload URL
      const uploadUrl = await generateUploadUrl();

      // Update progress
      setPendingUploads(prev => {
        const newMap = new Map(prev);
        const pending = newMap.get(fileKey);
        if (pending) newMap.set(fileKey, { ...pending, progress: 30 });
        return newMap;
      });

      // Upload file
      const response = await fetch(uploadUrl, {
        method: "POST",
        headers: { "Content-Type": file.type },
        body: file,
      });

      if (!response.ok) {
        throw new Error("Upload failed");
      }

      const { storageId } = await response.json();

      // Update progress
      setPendingUploads(prev => {
        const newMap = new Map(prev);
        const pending = newMap.get(fileKey);
        if (pending) newMap.set(fileKey, { ...pending, progress: 100 });
        return newMap;
      });

      // Add to completed attachments
      setAttachments(prev => [...prev, {
        storageId,
        name: file.name,
        type: file.type,
        size: file.size,
      }]);

      // Remove from pending
      setPendingUploads(prev => {
        const newMap = new Map(prev);
        newMap.delete(fileKey);
        return newMap;
      });
    } catch (error) {
      // Mark as error
      setPendingUploads(prev => {
        const newMap = new Map(prev);
        const pending = newMap.get(fileKey);
        if (pending) {
          newMap.set(fileKey, {
            ...pending,
            error: error instanceof Error ? error.message : "Upload failed"
          });
        }
        return newMap;
      });
    }
  }, [generateUploadUrl]);

  // Handle file selection
  const handleFiles = useCallback((files: FileList | File[]) => {
    const fileArray = Array.from(files);

    for (const file of fileArray) {
      const error = validateFile(file);
      if (error) {
        toast.error(`${file.name}: ${error}`);
        continue;
      }
      uploadFile(file);
    }
  }, [validateFile, uploadFile]);

  // Drag and drop handlers
  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files?.length) {
      handleFiles(e.dataTransfer.files);
    }
  }, [handleFiles]);

  // Remove an attachment
  const removeAttachment = useCallback((index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  }, []);

  // Remove a pending upload
  const removePendingUpload = useCallback((key: string) => {
    setPendingUploads(prev => {
      const newMap = new Map(prev);
      newMap.delete(key);
      return newMap;
    });
  }, []);

  const handleFormSubmit = async (data: EmailFormData) => {
    // Check if there are pending uploads
    if (pendingUploads.size > 0) {
      toast.error("Please wait for uploads to complete");
      return;
    }

    // Combine date and time into a timestamp
    const scheduledDateTime = new Date(
      `${data.scheduledDate}T${data.scheduledTime}`
    );
    const scheduledFor = scheduledDateTime.getTime();

    // Check if the scheduled time is in the future
    if (scheduledFor <= Date.now()) {
      toast.error("Scheduled time must be in the future");
      return;
    }

    await onSubmit({
      recipient: data.recipient,
      subject: data.subject,
      body: data.body,
      scheduledFor,
      attachments: attachments.length > 0 ? attachments : undefined,
    });

    reset();
    setAttachments([]);
    onOpenChange(false);
  };

  const isUploading = pendingUploads.size > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[525px]">
        <DialogHeader>
          <DialogTitle>Schedule Email</DialogTitle>
          <DialogDescription>
            Fill in the details below to schedule an email to be sent at a
            specific time.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(handleFormSubmit)}>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="recipient">Recipient Email</Label>
              <Input
                id="recipient"
                type="email"
                placeholder="recipient@example.com"
                {...register("recipient")}
              />
              {errors.recipient && (
                <p className="text-sm text-red-600">{errors.recipient.message}</p>
              )}
            </div>

            <div className="grid gap-2">
              <Label htmlFor="subject">Subject</Label>
              <Input
                id="subject"
                placeholder="Email subject"
                {...register("subject")}
              />
              {errors.subject && (
                <p className="text-sm text-red-600">{errors.subject.message}</p>
              )}
            </div>

            <div className="grid gap-2">
              <Label htmlFor="body">Message</Label>
              <Textarea
                id="body"
                placeholder="Email message"
                rows={5}
                {...register("body")}
              />
              {errors.body && (
                <p className="text-sm text-red-600">{errors.body.message}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="scheduledDate">Date</Label>
                <Input
                  id="scheduledDate"
                  type="date"
                  {...register("scheduledDate")}
                />
                {errors.scheduledDate && (
                  <p className="text-sm text-red-600">
                    {errors.scheduledDate.message}
                  </p>
                )}
              </div>

              <div className="grid gap-2">
                <Label htmlFor="scheduledTime">Time</Label>
                <Input
                  id="scheduledTime"
                  type="time"
                  {...register("scheduledTime")}
                />
                {errors.scheduledTime && (
                  <p className="text-sm text-red-600">
                    {errors.scheduledTime.message}
                  </p>
                )}
              </div>
            </div>

            {/* Attachments Section */}
            <div className="grid gap-2">
              <Label className="flex items-center gap-2">
                <Paperclip className="h-4 w-4" />
                Attachments
                <span className="text-xs text-muted-foreground">
                  ({attachments.length}/{MAX_ATTACHMENTS})
                </span>
              </Label>

              {/* Dropzone */}
              <div
                className={`
                  border-2 border-dashed rounded-lg p-4 text-center cursor-pointer
                  transition-colors
                  ${isDragging ? "border-primary bg-primary/5" : "border-muted-foreground/25 hover:border-primary/50"}
                  ${attachments.length >= MAX_ATTACHMENTS ? "opacity-50 cursor-not-allowed" : ""}
                `}
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
                onDragOver={handleDragOver}
                onDrop={handleDrop}
                onClick={() => attachments.length < MAX_ATTACHMENTS && fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  accept={ALLOWED_MIME_TYPES.join(",")}
                  onChange={(e) => e.target.files && handleFiles(e.target.files)}
                />
                <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  {isDragging ? "Drop files here" : "Drag & drop files or click to browse"}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  PDF, images, documents, spreadsheets, text (max 10MB each, 25MB total)
                </p>
              </div>

              {/* Attachment List */}
              {(attachments.length > 0 || pendingUploads.size > 0) && (
                <div className="space-y-2 mt-2">
                  {/* Completed attachments */}
                  {attachments.map((attachment, index) => {
                    const FileIcon = getFileIcon(attachment.type);
                    return (
                      <div
                        key={attachment.storageId}
                        className="flex items-center gap-2 p-2 bg-muted rounded-md"
                      >
                        <FileIcon className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm truncate">{attachment.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatFileSize(attachment.size)}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0"
                          onClick={() => removeAttachment(index)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    );
                  })}

                  {/* Pending uploads */}
                  {Array.from(pendingUploads.entries()).map(([key, pending]) => {
                    const FileIcon = getFileIcon(pending.file.type);
                    return (
                      <div
                        key={key}
                        className={`flex items-center gap-2 p-2 rounded-md ${pending.error ? "bg-red-50" : "bg-muted"}`}
                      >
                        <FileIcon className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm truncate">{pending.file.name}</p>
                          {pending.error ? (
                            <p className="text-xs text-red-600">{pending.error}</p>
                          ) : (
                            <div className="w-full bg-gray-200 rounded-full h-1 mt-1">
                              <div
                                className="bg-primary h-1 rounded-full transition-all"
                                style={{ width: `${pending.progress}%` }}
                              />
                            </div>
                          )}
                        </div>
                        {pending.error && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-6 w-6 p-0"
                            onClick={() => removePendingUpload(key)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Total size indicator */}
              {attachments.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  Total size: {formatFileSize(currentTotalSize)} / {formatFileSize(MAX_TOTAL_SIZE)}
                </p>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || isUploading}>
              {isSubmitting ? "Scheduling..." : isUploading ? "Uploading..." : "Schedule Email"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
