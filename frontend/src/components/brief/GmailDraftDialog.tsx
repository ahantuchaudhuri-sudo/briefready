import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ExternalLink, Loader2, Mail } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { apiGet, apiPost, ApiError } from "@/lib/api";
import { questionsEmail } from "@/lib/brief/exportBrief";
import type { Brief, GmailDraftRequest, GmailDraftResponse, GmailProfile } from "@/lib/brief/types";

const errText = (err: unknown, fallback: string) => {
  const d = err instanceof ApiError ? (err.body as { detail?: unknown } | null)?.detail : null;
  if (typeof d === "string") return d;
  if (Array.isArray(d)) return "Check the email address.";
  return fallback;
};

export default function GmailDraftDialog({ brief }: { brief: Brief }) {
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [result, setResult] = useState<GmailDraftResponse | null>(null);
  const openCount = brief.questions.filter((q) => !q.answered).length;

  const profile = useQuery({
    queryKey: ["gmail-profile"],
    queryFn: () => apiGet<GmailProfile>("/gmail/profile"),
    enabled: open,
    staleTime: 300_000,
  });

  const draft = useMutation({
    mutationFn: () =>
      apiPost<GmailDraftResponse>("/gmail/draft", {
        to: to.trim() || null,
        subject,
        body,
      } satisfies GmailDraftRequest),
    onSuccess: (res) => {
      setResult(res);
      toast.success("Gmail draft created. Review and send it from Gmail.");
    },
    onError: (err) => toast.error(errText(err, "Could not create the Gmail draft.")),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) {
          const e = questionsEmail(brief);
          setSubject(e.subject);
          setBody(e.body);
          setResult(null);
        }
      }}
    >
      <DialogTrigger
        render={
          <Button size="sm" variant="outline" data-testid="gmail-draft-open-button" disabled={openCount === 0}>
            <Mail className="size-3.5" /> Gmail draft
          </Button>
        }
      />
      <DialogContent data-testid="gmail-draft-dialog" className="border-border bg-[#0D1117] sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-heading">Turn open questions into a Gmail draft</DialogTitle>
          <DialogDescription>
            Creates a draft in{" "}
            <span className="text-accent-foreground" data-testid="gmail-account">
              {profile.data?.email ?? (profile.isError ? "your Gmail (unavailable)" : "your Gmail…")}
            </span>
            . Nothing is sent: you review it in Gmail and press Send yourself.
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <a
            href={result.url}
            target="_blank"
            rel="noreferrer"
            data-testid="gmail-draft-result-link"
            className="flex items-center gap-2 rounded-lg border border-primary/50 bg-accent p-3 text-sm text-accent-foreground transition-colors duration-150 hover:bg-primary/20"
          >
            <ExternalLink className="size-4" /> Open the draft in Gmail
          </a>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="gmail-to">Client email (optional)</Label>
              <Input
                id="gmail-to"
                type="email"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                placeholder="client@example.com"
                data-testid="gmail-draft-to-input"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="gmail-subject">Subject</Label>
              <Input
                id="gmail-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                data-testid="gmail-draft-subject-input"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="gmail-body">Message ({openCount} open question{openCount === 1 ? "" : "s"})</Label>
              <Textarea
                id="gmail-body"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                data-testid="gmail-draft-body-input"
                className="max-h-[45vh] min-h-[220px] font-mono text-xs leading-relaxed"
              />
            </div>
          </div>
        )}

        <DialogFooter>
          {!result && (
            <Button
              onClick={() => draft.mutate()}
              disabled={!subject.trim() || !body.trim() || draft.isPending}
              data-testid="gmail-draft-create-button"
            >
              {draft.isPending ? <Loader2 className="size-4 animate-spin" /> : <Mail className="size-4" />} Create draft
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
