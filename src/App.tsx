import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../convex/_generated/api";
import { EmailCalendar } from "./components/EmailCalendar";
import { ScheduleEmailDialog } from "./components/ScheduleEmailDialog";
import { Doc } from "../convex/_generated/dataModel";
import { toast } from "sonner";
import { Button } from "./components/ui/button";
import { Calendar as CalendarIcon } from "lucide-react";

function App() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  const emails = useQuery(api.emails.list) || [];
  const createEmail = useMutation(api.emails.create);
  const deleteEmail = useMutation(api.emails.remove);

  const handleSelectSlot = (start: Date) => {
    setSelectedDate(start);
    setIsDialogOpen(true);
  };

  const handleSelectEvent = (email: Doc<"scheduledEmails">) => {
    // Show email details in a simple alert for now
    const statusEmoji = email.status === "sent" ? "✅" : email.status === "failed" ? "❌" : "⏳";
    const message = `${statusEmoji} Status: ${email.status}\nTo: ${email.recipient}\nSubject: ${email.subject}\n\nScheduled for: ${new Date(email.scheduledFor).toLocaleString()}`;

    if (email.status === "pending") {
      const shouldDelete = confirm(message + "\n\nDo you want to delete this scheduled email?");
      if (shouldDelete) {
        handleDeleteEmail(email._id);
      }
    } else {
      alert(message);
    }
  };

  const handleSubmitEmail = async (data: {
    recipient: string;
    subject: string;
    body: string;
    scheduledFor: number;
  }) => {
    try {
      await createEmail(data);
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
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center">
            <h1 className="text-3xl font-bold text-gray-900">Email Scheduler</h1>
            <Button onClick={() => setIsDialogOpen(true)}>
              <CalendarIcon className="mr-2 h-4 w-4" />
              Schedule Email
            </Button>
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="mb-4 flex gap-4 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-blue-500 rounded"></div>
            <span>Pending</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-green-500 rounded"></div>
            <span>Sent</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-red-500 rounded"></div>
            <span>Failed</span>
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
    </div>
  );
}

export default App;
