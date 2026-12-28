import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CalendarPlus, ExternalLink, Loader2, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiPost, ApiError } from "@/lib/api";
import type {
  Brief,
  CalendarDeadlineRequest,
  CalendarDeadlineResponse,
  DeadlineParseRequest,
  DeadlineParseResponse,
} from "@/lib/brief/types";

const REMINDERS = [0, 1, 2, 3, 7, 14];
const reminderName = (d: number) => (d === 0 ? "On the day" : `${d} day${d === 1 ? "" : "s"} before`);

const errText = (err: unknown, fallback: string) => {
  const d = err instanceof ApiError ? (err.body as { detail?: unknown } | null)?.detail : null;
  return typeof d === "string" ? d : fallback;
};

interface Props {
  brief: Brief;
  onSaved: (eventId: string, url: string) => void;
}

export default function CalendarDeadlineDialog({ brief, onSaved }: Props) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState<string | null>(null);
  const [reminder, setReminder] = useState("2");
  const [result, setResult] = useState<CalendarDeadlineResponse | null>(null);

  const deadline =
    brief.points.find((p) => p.topic === "deadline" && p.label === "confirmed") ??
    brief.points.find((p) => p.topic === "deadline" && p.label === "unclear");
  const confirmed = deadline?.label === "confirmed";
  const project = brief.title.replace(/^Draft brief:\s*/i, "") || "Project";

  const parsed = useQuery({
    queryKey: ["parse-deadline", deadline?.value ?? ""],
    queryFn: () => apiPost<DeadlineParseResponse>("/calendar/parse-deadline", { text: deadline!.value } satisfies DeadlineParseRequest),
    enabled: open && !!deadline,
    staleTime: 300_000,
  });
  const value = date ?? parsed.data?.date ?? "";

  const save = useMutation({
    mutationFn: () => {
      const open = brief.questions.filter((q) => !q.answered);
      const description = [
        `Deadline from BriefReady brief "${brief.title}".`,
        deadline?.quote ? `Client wrote: "${deadline.quote}"` : "Date entered manually (not quoted from the client).",
        "",
        `Original request: "${brief.request}"`,
        open.length ? `\nOpen client questions (${open.length}):\n${open.map((q, i) => `${i + 1}. ${q.text}`).join("\n")}` : "",
      ].join("\n");
      return apiPost<CalendarDeadlineResponse>("/calendar/deadline", {
        event_id: brief.calendarEventId ?? null,
        date: value,
        title: project,
        description,
        reminder_days: Number(reminder),
      } satisfies CalendarDeadlineRequest);
    },
    onSuccess: (res) => {
      setResult(res);
      onSaved(res.event_id, res.url);
      toast.success(res.updated ? "Calendar deadline updated" : "Deadline added to Google Calendar");
    },
    onError: (err) => toast.error(errText(err, "Could not save to Google Calendar.")),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) {
          setResult(null);
          setDate(null);
        }
      }}
    >
      <DialogTrigger
        render={
          <Button size="sm" variant="secondary" data-testid="calendar-open-button">
            <CalendarPlus className="size-3.5" /> Calendar
          </Button>
        }
      />
      <DialogContent data-testid="calendar-dialog" className="border-border bg-[#0D1117]">
        <DialogHeader>
          <DialogTitle className="font-heading">Add the deadline to Google Calendar</DialogTitle>
          <DialogDescription>
            An all-day “Deadline: {project}” event on your primary calendar, with a popup and email reminder.
            {brief.calendarEventId && " This brief already has an event; saving updates it."}
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <a
            href={result.url}
            target="_blank"
            rel="noreferrer"
            data-testid="calendar-result-link"
            className="flex items-center gap-2 rounded-lg border border-primary/50 bg-accent p-3 text-sm text-accent-foreground transition-colors duration-150 hover:bg-primary/20"
          >
            <ExternalLink className="size-4" /> Open the event in Google Calendar
          </a>
        ) : (
          <div className="flex flex-col gap-3">
            <div data-testid="calendar-deadline-source" className="rounded-lg border border-border bg-[#121824] p-3 text-sm">
              {deadline ? (
                <>
                  <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
                    Brief deadline · {confirmed ? "confirmed" : "unclear"}
                  </span>
                  <p className="mt-1 text-zinc-200">
                    {deadline.value}
                    {deadline.quote && <span className="text-zinc-500"> (client wrote “{deadline.quote}”)</span>}
                  </p>
                </>
              ) : (
                <p className="text-zinc-400">No deadline in this brief yet.</p>
              )}
            </div>
            {(!confirmed || (open && !parsed.isLoading && !parsed.data?.date)) && (
              <p data-testid="calendar-unconfirmed-warning" className="flex items-start gap-2 text-xs text-[#FACC15]">
                <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
                {confirmed
                  ? "Couldn't read an exact date from the wording. Pick the date yourself."
                  : "The client hasn't confirmed a date. Pick one only if you've agreed it, or ask the client first."}
              </p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cal-date">Date</Label>
                <Input
                  id="cal-date"
                  type="date"
                  value={value}
                  onChange={(e) => setDate(e.target.value)}
                  data-testid="calendar-date-input"
                  className="[color-scheme:dark]"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Reminder</Label>
                <Select value={reminder} onValueChange={(v: string) => setReminder(v)}>
                  <SelectTrigger data-testid="calendar-reminder-select" className="w-full">
                    <SelectValue>{(v) => reminderName(Number(v))}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {REMINDERS.map((d) => (
                      <SelectItem key={d} value={String(d)}>
                        {reminderName(d)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {parsed.data && (
              <p className="font-mono text-[10px] text-zinc-500">
                Read from the wording, relative to today ({parsed.data.today}, {parsed.data.timezone}).
              </p>
            )}
          </div>
        )}

        <DialogFooter>
          {!result && (
            <Button onClick={() => save.mutate()} disabled={!value || save.isPending} data-testid="calendar-save-button">
              {save.isPending ? <Loader2 className="size-4 animate-spin" /> : <CalendarPlus className="size-4" />}{" "}
              {brief.calendarEventId ? "Update event" : "Add to calendar"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
