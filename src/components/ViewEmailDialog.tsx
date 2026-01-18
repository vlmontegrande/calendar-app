import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { Button } from "./ui/button";
import { Label } from "./ui/label";
import { Doc } from "../../convex/_generated/dataModel";
import { Paperclip, FileText, Image, FileSpreadsheet } from "lucide-react";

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

interface ViewEmailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  email: Doc<"scheduledEmails"> | null;
  onDelete?: (id: string) => void;
}

export function ViewEmailDialog({
  open,
  onOpenChange,
  email,
  onDelete,
}: ViewEmailDialogProps) {
  if (!email) return null;

  const statusConfig = {
    pending: { label: "Pending", color: "text-blue-600", bgColor: "bg-blue-100" },
    sent: { label: "Sent", color: "text-green-600", bgColor: "bg-green-100" },
    failed: { label: "Failed", color: "text-red-600", bgColor: "bg-red-100" },
  };

  const status = statusConfig[email.status];
  const scheduledDate = new Date(email.scheduledFor);

  const handleDelete = () => {
    if (onDelete) {
      onDelete(email._id);
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[525px]">
        <DialogHeader>
          <DialogTitle>Email Details</DialogTitle>
          <DialogDescription>
            View the details of this scheduled email.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label className="text-sm font-semibold">Status</Label>
            <div className="flex items-center gap-2">
              <span
                className={`px-3 py-1 rounded-full text-sm font-medium ${status.color} ${status.bgColor}`}
              >
                {status.label}
              </span>
            </div>
          </div>

          <div className="grid gap-2">
            <Label className="text-sm font-semibold">Recipient</Label>
            <p className="text-sm text-gray-700">{email.recipient}</p>
          </div>

          <div className="grid gap-2">
            <Label className="text-sm font-semibold">Subject</Label>
            <p className="text-sm text-gray-700">{email.subject}</p>
          </div>

          <div className="grid gap-2">
            <Label className="text-sm font-semibold">Message</Label>
            <p className="text-sm text-gray-700 whitespace-pre-wrap">
              {email.body}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label className="text-sm font-semibold">Scheduled Date</Label>
              <p className="text-sm text-gray-700">
                {format(scheduledDate, "MMM dd, yyyy")}
              </p>
            </div>

            <div className="grid gap-2">
              <Label className="text-sm font-semibold">Scheduled Time</Label>
              <p className="text-sm text-gray-700">
                {format(scheduledDate, "h:mm a")}
              </p>
            </div>
          </div>

          {/* Attachments Section */}
          {email.attachments && email.attachments.length > 0 && (
            <div className="grid gap-2">
              <Label className="text-sm font-semibold flex items-center gap-2">
                <Paperclip className="h-4 w-4" />
                Attachments ({email.attachments.length})
              </Label>
              <div className="space-y-2">
                {email.attachments.map((attachment, index) => {
                  const FileIcon = getFileIcon(attachment.type);
                  return (
                    <div
                      key={index}
                      className="flex items-center gap-2 p-2 bg-muted rounded-md"
                    >
                      <FileIcon className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm truncate">{attachment.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatFileSize(attachment.size)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
          {email.status === "pending" && onDelete && (
            <Button
              type="button"
              variant="destructive"
              onClick={handleDelete}
            >
              Delete
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
