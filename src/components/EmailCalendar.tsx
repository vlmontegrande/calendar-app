import { useState, useCallback, useMemo } from "react";
import { Calendar, dateFnsLocalizer, View } from "react-big-calendar";
import { format, parse, startOfWeek, getDay } from "date-fns";
import { enUS } from "date-fns/locale/en-US";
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

  // Custom event style based on status - using shadcn color tokens
  const eventStyleGetter = (event: CalendarEvent) => {
    const email = event.resource;

    // Colors matching shadcn theme
    const statusColors = {
      pending: {
        backgroundColor: "hsl(221.2 83.2% 53.3%)", // primary blue
        color: "hsl(210 40% 98%)",
      },
      sent: {
        backgroundColor: "hsl(142.1 76.2% 36.3%)", // emerald-500
        color: "white",
      },
      failed: {
        backgroundColor: "hsl(0 84.2% 60.2%)", // destructive red
        color: "hsl(210 40% 98%)",
      },
    };

    const colors = statusColors[email.status as keyof typeof statusColors] || statusColors.pending;

    return {
      style: {
        backgroundColor: colors.backgroundColor,
        color: colors.color,
        borderRadius: "calc(0.5rem - 2px)",
        border: "none",
        boxShadow: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
        fontWeight: 500,
        fontSize: "0.75rem",
      },
    };
  };

  return (
    <div className="h-[650px]">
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
