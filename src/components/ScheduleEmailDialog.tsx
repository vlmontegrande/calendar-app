import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { format } from "date-fns";
import { toast } from "sonner";
import { useEffect } from "react";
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
  }) => void;
  initialDate?: Date;
}

export function ScheduleEmailDialog({
  open,
  onOpenChange,
  onSubmit,
  initialDate,
}: ScheduleEmailDialogProps) {
  const defaultDate = initialDate || new Date();
  const defaultTime = format(defaultDate, "HH:mm");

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

  // Reset form with new date when dialog opens or initialDate changes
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
    }
  }, [open, initialDate, reset]);

  const handleFormSubmit = async (data: EmailFormData) => {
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
    });

    reset();
    onOpenChange(false);
  };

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
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Scheduling..." : "Schedule Email"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
