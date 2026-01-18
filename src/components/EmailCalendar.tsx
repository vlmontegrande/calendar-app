import { useState, useCallback, useMemo } from "react";
import { Calendar, dateFnsLocalizer, View } from "react-big-calendar";
import { format, parse, startOfWeek, getDay } from "date-fns";
import enUS from "date-fns/locale/en-US";
import "react-big-calendar/lib/css/react-big-calendar.css";
import { Doc } from "../../convex/_generated/dataModel";

const locales = {
  "en-US": enUS,
};

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales,
});

interface CalendarEvent {
  id: string;
  title: string;
  start: Date;
  end: Date;
  resource: Doc<"scheduledEmails">;
}

interface EmailCalendarProps {
  emails: Doc<"scheduledEmails">[];
  onSelectSlot: (start: Date, end: Date) => void;
  onSelectEvent: (email: Doc<"scheduledEmails">) => void;
}

export function EmailCalendar({
  emails,
  onSelectSlot,
  onSelectEvent,
}: EmailCalendarProps) {
  const [view, setView] = useState<View>("month");
  const [date, setDate] = useState(new Date());

  // Transform emails into calendar events
  const events: CalendarEvent[] = useMemo(
    () =>
      emails.map((email) => ({
        id: email._id,
        title: `To: ${email.recipient} - ${email.subject}`,
        start: new Date(email.scheduledFor),
        end: new Date(email.scheduledFor + 30 * 60 * 1000), // 30 minutes duration
        resource: email,
      })),
    [emails]
  );

  const handleSelectSlot = useCallback(
    (slotInfo: { start: Date; end: Date }) => {
      onSelectSlot(slotInfo.start, slotInfo.end);
    },
    [onSelectSlot]
  );

  const handleSelectEvent = useCallback(
    (event: CalendarEvent) => {
      onSelectEvent(event.resource);
    },
    [onSelectEvent]
  );

  // Custom event style based on status
  const eventStyleGetter = (event: CalendarEvent) => {
    const email = event.resource;
    let backgroundColor = "#3b82f6"; // blue for pending

    if (email.status === "sent") {
      backgroundColor = "#10b981"; // green for sent
    } else if (email.status === "failed") {
      backgroundColor = "#ef4444"; // red for failed
    }

    return {
      style: {
        backgroundColor,
        borderRadius: "4px",
        opacity: 0.8,
        color: "white",
        border: "0px",
        display: "block",
      },
    };
  };

  return (
    <div className="h-[600px] bg-white p-4 rounded-lg shadow">
      <Calendar
        localizer={localizer}
        events={events}
        startAccessor="start"
        endAccessor="end"
        view={view}
        onView={setView}
        date={date}
        onNavigate={setDate}
        onSelectSlot={handleSelectSlot}
        onSelectEvent={handleSelectEvent}
        selectable
        eventPropGetter={eventStyleGetter}
        popup
      />
    </div>
  );
}
