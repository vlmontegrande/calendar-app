import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../convex/_generated/api";
import { EmailCalendar } from "./components/EmailCalendar";
import { ScheduleEmailDialog } from "./components/ScheduleEmailDialog";
import { ViewEmailDialog } from "./components/ViewEmailDialog";
import { Doc } from "../convex/_generated/dataModel";
import { toast } from "sonner";
import { Button } from "./components/ui/button";
import { Calendar as CalendarIcon } from "lucide-react";

function App() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isViewDialogOpen, setIsViewDialogOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  const [selectedEmail, setSelectedEmail] = useState<Doc<"scheduledEmails"> | null>(null);
  const emails = useQuery(api.emails.list) || [];
  const createEmail = useMutation(api.emails.create);
  const deleteEmail = useMutation(api.emails.remove);

  const handleSelectSlot = (start: Date) => {
    setSelectedDate(start);
    setIsDialogOpen(true);
  };

  const handleSelectEvent = (email: Doc<"scheduledEmails">) => {
    setSelectedEmail(email);
    setIsViewDialogOpen(true);
  };

  const handleSubmitEmail = async (data: {
    recipient: string;
    subject: string;
    body: string;
    scheduledFor: number;
    attachments?: {
      storageId: string;
      name: string;
      type: string;
      size: number;
    }[];
  }) => {
    try {
      await createEmail(data as any);
      toast.success("Email scheduled successfully!");
    } catch (error) {
      toast.error("Failed to schedule email");
      console.error(error);
    }
  };

  const handleDeleteEmail = async (id: string) => {
    try {
      await deleteEmail({ id: id as any });
      toast.success("Email deleted successfully!");
    } catch (error) {
      toast.error("Failed to delete email");
      console.error(error);
    }
  };

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-7xl mx-auto py-4 px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <CalendarIcon className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-xl font-semibold tracking-tight">Email Scheduler</h1>
                <p className="text-sm text-muted-foreground">Plan and visualize your scheduled mail</p>
              </div>
            </div>
            <Button onClick={() => setIsDialogOpen(true)} className="shadow-sm">
              <CalendarIcon className="mr-2 h-4 w-4" />
              Schedule Email
            </Button>
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="mb-4 flex items-center gap-6">
          <span className="text-sm font-medium text-muted-foreground">Status:</span>
          <div className="flex gap-4 text-sm">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-primary shadow-sm"></div>
              <span className="text-muted-foreground">Pending</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-sm"></div>
              <span className="text-muted-foreground">Sent</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-destructive shadow-sm"></div>
              <span className="text-muted-foreground">Failed</span>
            </div>
          </div>
        </div>
        <EmailCalendar
          emails={emails}
          onSelectSlot={handleSelectSlot}
          onSelectEvent={handleSelectEvent}
        />
      </main>

      <ScheduleEmailDialog
        open={isDialogOpen}
        onOpenChange={setIsDialogOpen}
        onSubmit={handleSubmitEmail}
        initialDate={selectedDate}
      />

      <ViewEmailDialog
        open={isViewDialogOpen}
        onOpenChange={setIsViewDialogOpen}
        email={selectedEmail}
        onDelete={handleDeleteEmail}
      />
    </div>
  );
}

export default App;
