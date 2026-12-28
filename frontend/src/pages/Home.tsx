import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { motion } from "motion/react";
import { Copy, Download, FileCode2, FileDown, FilePlus2, FileText, Loader2, Plus, Quote, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import { apiPostBlob } from "@/lib/api";
import { analyse, sourceTextFor, uid } from "@/lib/brief/engine";
import { copyText, downloadBlob, downloadFile, toExportPayload, toMarkdown, toPlainText } from "@/lib/brief/exportBrief";
import { SAMPLES } from "@/lib/brief/samples";
import type { Brief, BriefPoint, ChecklistItem, ClientQuestion, Label } from "@/lib/brief/types";
import SourcePane from "@/components/brief/SourcePane";
import PointCard from "@/components/brief/PointCard";
import ChecklistPanel from "@/components/brief/ChecklistPanel";
import QuestionsPanel from "@/components/brief/QuestionsPanel";
import EmptyState from "@/components/brief/EmptyState";
import ReplyPanel from "@/components/brief/ReplyPanel";
import NotionExportDialog from "@/components/brief/NotionExportDialog";
import LibrarySheet from "@/components/brief/LibrarySheet";
import CalendarDeadlineDialog from "@/components/brief/CalendarDeadlineDialog";
import { loadLibrary, saveLibrary, upsert } from "@/lib/brief/library";
import { LABEL_META, LABEL_ORDER } from "@/components/brief/labels";

const STORAGE = "briefready:v1";

interface Saved {
  request: string;
  brief: Brief | null;
}

function load(): Saved {
  try {
    const raw = localStorage.getItem(STORAGE);
    if (raw) return JSON.parse(raw) as Saved;
  } catch {
    /* ignore corrupt storage */
  }
  return { request: "", brief: null };
}

type Selection = { id: string; target: "card" | "source"; tick: number } | null;

export default function Home() {
  const [initial] = useState(load);
  const [request, setRequest] = useState(initial.request);
  const [brief, setBrief] = useState<Brief | null>(initial.brief);
  const [mode, setMode] = useState<"edit" | "review">(initial.brief ? "review" : "edit");
  const [selection, setSelection] = useState<Selection>(null);
  const [library, setLibrary] = useState<Brief[]>(() => {
    const lib = loadLibrary();
    return initial.brief?.id ? upsert(lib, initial.brief) : lib;
  });
  const [libraryOpen, setLibraryOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem(STORAGE, JSON.stringify({ request, brief } satisfies Saved));
  }, [request, brief]);

  // Every edit autosaves the brief into the browser's library.
  useEffect(() => {
    if (!brief?.id) return;
    setLibrary((lib) => {
      const next = upsert(lib, brief);
      saveLibrary(next);
      return next;
    });
  }, [brief]);

  useEffect(() => {
    if (!selection) return;
    const el = document.getElementById(`${selection.target === "card" ? "card" : "src"}-${selection.id}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [selection]);

  const runAnalysis = (text = request, keepIdentity = true) => {
    if (text.trim().length < 3) {
      toast.error("Paste a client request first.");
      return;
    }
    const fresh = analyse(text);
    // Re-analysing the same project keeps its identity (library entry, Notion row).
    const b = brief && keepIdentity
      ? {
          ...fresh,
          id: brief.id ?? fresh.id,
          notionRowId: brief.notionRowId,
          notionRowUrl: brief.notionRowUrl,
          calendarEventId: brief.calendarEventId,
          calendarEventUrl: brief.calendarEventUrl,
        }
      : fresh;
    setBrief(b);
    setMode("review");
    setSelection(null);
    const c = (l: Label) => b.points.filter((p) => p.label === l).length;
    toast.success(`Brief drafted: ${c("confirmed")} confirmed · ${c("unclear")} unclear · ${c("missing")} missing`);
  };

  const patchBrief = (patch: Partial<Brief>) =>
    setBrief((b) => (b ? { ...b, ...patch, updatedAt: new Date().toISOString() } : b));
  const updatePoint = (id: string, patch: Partial<BriefPoint>) =>
    setBrief((b) => (b ? { ...b, points: b.points.map((p) => (p.id === id ? { ...p, ...patch } : p)) } : b));
  const deletePoint = (id: string) =>
    setBrief((b) => (b ? { ...b, points: b.points.filter((p) => p.id !== id) } : b));
  const addPoint = () => {
    if (!brief) return;
    const p: BriefPoint = {
      id: uid("pt"),
      topic: "other",
      label: "unclear",
      value: "New point",
      quote: null,
      start: -1,
      end: -1,
      vagueTerms: [],
      note: "Added by you.",
    };
    patchBrief({ points: [...brief.points, p] });
    setSelection({ id: p.id, target: "card", tick: Date.now() });
  };

  const reset = () => {
    setBrief(null);
    setRequest("");
    setMode("edit");
  };

  const copy = (kind: "md" | "plain") => {
    if (!brief) return;
    copyText(kind === "md" ? toMarkdown(brief) : toPlainText(brief))
      .then(() => toast.success(kind === "md" ? "Brief copied as Markdown" : "Brief copied as plain text"))
      .catch(() => toast.error("Copy blocked by the browser"));
  };

  const pdf = useMutation({
    mutationFn: (b: Brief) => apiPostBlob("/export/pdf", toExportPayload(b)),
    onSuccess: (blob, b) => {
      const slug = b.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "brief";
      downloadBlob(`${slug}.pdf`, blob);
      toast.success("PDF scope document downloaded");
    },
    onError: () => toast.error("PDF export failed. Try again, or copy the brief as Markdown."),
  });

  const counts = Object.fromEntries(
    LABEL_ORDER.map((l) => [l, brief?.points.filter((p) => p.label === l).length ?? 0]),
  ) as Record<Label, number>;

  return (
    <div className="grid-bg min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-[#1F2937] bg-[#111720]/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1500px] items-center justify-between gap-3 px-4 lg:px-6">
          <div className="flex items-center gap-3" data-testid="brand">
            <span className="relative flex size-3">
              <span className="radar-ping absolute inline-flex size-full rounded-full bg-primary" />
              <span className="relative inline-flex size-3 rounded-full bg-primary" />
            </span>
            <span className="font-heading text-xl font-bold tracking-tight">
              Brief<span className="text-primary">Ready</span>
            </span>
            <span className="hidden font-mono text-[11px] text-muted-foreground md:inline">
              Turn vague project requests into clear, editable briefs
            </span>
          </div>
          <div className="flex items-center gap-2">
            <LibrarySheet
              library={library}
              currentId={brief?.id ?? null}
              open={libraryOpen}
              onOpenChange={setLibraryOpen}
              onOpenBrief={(b) => {
                setBrief(b);
                setRequest(b.request);
                setMode("review");
                setSelection(null);
                setLibraryOpen(false);
              }}
              onDelete={(id) => {
                setLibrary((lib) => {
                  const next = lib.filter((x) => x.id !== id);
                  saveLibrary(next);
                  return next;
                });
                if (brief?.id === id) reset();
              }}
            />
            {brief && (
              <Button variant="ghost" size="sm" onClick={reset} data-testid="new-brief-button">
                <FilePlus2 className="size-4" /> <span className="hidden sm:inline">New brief</span>
              </Button>
            )}
            <a
              href="/briefready-source.zip"
              download
              data-testid="download-zip-button"
              className={cn(
                buttonVariants({ variant: "outline", size: "sm" }),
                "border-primary/40 text-accent-foreground hover:bg-accent",
              )}
            >
              <FileCode2 className="size-4" /> <span className="hidden sm:inline">Source</span> .zip
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1500px] grid-cols-1 gap-5 p-4 lg:grid-cols-12 lg:p-6">
        <div className="lg:col-span-5">
          <SourcePane
            request={request}
            onRequestChange={setRequest}
            mode={mode}
            brief={brief}
            selectedId={selection?.id ?? null}
            onSelect={(id) => setSelection({ id, target: "card", tick: Date.now() })}
            onAnalyse={() => runAnalysis()}
            onEdit={() => {
              if (brief) setRequest(brief.request);
              setMode("edit");
            }}
          />
        </div>

        <section
          data-testid="brief-pane"
          className="rounded-xl border border-border bg-card/90 p-5 shadow-2xl shadow-black/40 backdrop-blur lg:col-span-7"
        >
          {!brief ? (
            <EmptyState
              onTryExample={() => {
                setRequest(SAMPLES[0].text);
                runAnalysis(SAMPLES[0].text, false);
              }}
            />
          ) : (
            <motion.div
              key={brief.analysedAt}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="flex flex-col gap-7"
            >
              <div className="flex flex-col gap-3">
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-primary">
                  Step 2 · Draft brief (everything below is editable)
                </p>
                <Input
                  value={brief.title}
                  onChange={(e) => patchBrief({ title: e.target.value })}
                  data-testid="brief-title-input"
                  className="h-12 border-transparent bg-transparent px-1 font-heading text-2xl font-bold tracking-tight text-zinc-100 hover:border-border sm:text-3xl"
                />
                <div className="flex flex-wrap items-center gap-2" data-testid="brief-stats">
                  {LABEL_ORDER.map((l) => (
                    <a
                      key={l}
                      href={`#sec-${l}`}
                      data-testid={`stat-${l}`}
                      className={cn(
                        "rounded-full border px-2.5 py-1 font-mono text-xs transition-transform duration-150 hover:-translate-y-0.5",
                        LABEL_META[l].chip,
                      )}
                    >
                      {counts[l]} {LABEL_META[l].name}
                    </a>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2 rounded-lg border border-border bg-[#0D1117]/80 p-2">
                  <Button size="sm" onClick={() => copy("md")} data-testid="copy-markdown-button">
                    <Copy className="size-3.5" /> Copy brief (Markdown)
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => copy("plain")} data-testid="copy-plaintext-button">
                    <Copy className="size-3.5" /> Copy plain text
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => pdf.mutate(brief)}
                    disabled={pdf.isPending}
                    data-testid="export-pdf-button"
                  >
                    {pdf.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <FileText className="size-3.5" />} PDF
                  </Button>
                  <NotionExportDialog
                    brief={brief}
                    onBoardSaved={(notionRowId, notionRowUrl) => patchBrief({ notionRowId, notionRowUrl })}
                  />
                  <CalendarDeadlineDialog
                    brief={brief}
                    onSaved={(calendarEventId, calendarEventUrl) => patchBrief({ calendarEventId, calendarEventUrl })}
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => downloadFile("brief.md", toMarkdown(brief))}
                    data-testid="download-brief-md-button"
                  >
                    <FileDown className="size-3.5" /> Download .md
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => runAnalysis(brief.request)}
                    data-testid="reanalyse-button"
                    className="ml-auto text-muted-foreground"
                  >
                    <RotateCcw className="size-3.5" /> Re-run rules
                  </Button>
                </div>
              </div>

              <figure data-testid="brief-original-quote" className="rounded-lg border-l-4 border-primary bg-[#1E3A2F]/30 p-4">
                <figcaption className="mb-1.5 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                  <Quote className="size-3.5 text-primary" /> Original request, quoted
                </figcaption>
                <blockquote className="whitespace-pre-wrap font-mono text-sm leading-relaxed text-zinc-200">
                  “{brief.request}”
                </blockquote>
              </figure>

              {LABEL_ORDER.map((l) => {
                const pts = brief.points.filter((p) => p.label === l);
                return (
                  <section key={l} id={`sec-${l}`} data-testid={`section-${l}`} className="scroll-mt-24">
                    <h3 className="mb-3 flex items-center gap-2 font-heading text-lg font-semibold text-zinc-100">
                      <span className={cn("size-2.5 rounded-full", LABEL_META[l].dot)} />
                      {LABEL_META[l].section}
                      <span className="font-mono text-xs font-normal text-muted-foreground">({pts.length})</span>
                    </h3>
                    {pts.length === 0 ? (
                      <p className="rounded-md border border-dashed border-border px-3 py-2 text-sm text-muted-foreground">
                        None.
                      </p>
                    ) : (
                      <div className="grid gap-2.5 md:grid-cols-2">
                        {pts.map((p) => (
                          <PointCard
                            key={p.id}
                            point={p}
                            sourceText={sourceTextFor(brief, p)}
                            selected={selection?.id === p.id}
                            onLocate={() => {
                              setSelection({ id: p.id, target: "source", tick: Date.now() });
                            }}
                            onChange={(patch) => updatePoint(p.id, patch)}
                            onDelete={() => deletePoint(p.id)}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
              <Button variant="outline" onClick={addPoint} data-testid="add-point-button" className="self-start">
                <Plus className="size-4" /> Add a point
              </Button>

              <ChecklistPanel items={brief.checklist} points={brief.points} onChange={(checklist: ChecklistItem[]) => patchBrief({ checklist })} />
              <QuestionsPanel brief={brief} onChange={(questions: ClientQuestion[]) => patchBrief({ questions })} />
              <ReplyPanel
                brief={brief}
                onApply={(b) => setBrief({ ...b, updatedAt: new Date().toISOString() })}
                selectedId={selection?.id ?? null}
                onSelect={(id) => setSelection({ id, target: "card", tick: Date.now() })}
              />

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
                <p className="font-mono text-xs text-muted-foreground">Done editing? Send it back to the client.</p>
                <div className="flex gap-2">
                  <Button onClick={() => copy("md")} data-testid="copy-markdown-bottom-button">
                    <Copy className="size-4" /> Copy full brief
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => pdf.mutate(brief)}
                    disabled={pdf.isPending}
                    data-testid="export-pdf-bottom-button"
                  >
                    <FileText className="size-4" /> PDF
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => downloadFile("brief.md", toMarkdown(brief))}
                    data-testid="download-brief-md-bottom-button"
                  >
                    <Download className="size-4" /> .md
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </section>
      </main>
      <footer className="mx-auto max-w-[1500px] px-6 pb-8 font-mono text-[11px] text-muted-foreground">
        BriefReady · deterministic rules, exact quotes, no silent invention. Pasted text is shown as plain text and
        never run as code.
      </footer>
      <Toaster richColors />
    </div>
  );
}
