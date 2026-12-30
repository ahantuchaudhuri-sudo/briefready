import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type UIEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  AnimatePresence,
  LayoutGroup,
  MotionConfig,
  motion,
  useScroll,
  useSpring,
  type Variants,
} from "motion/react";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileDown,
  FilePlus2,
  FileText,
  ListChecks,
  Loader2,
  MailOpen,
  MessageCircleQuestion,
  PencilLine,
  Plus,
  Quote,
  RotateCcw,
  ScanSearch,
  Search,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import { apiPostBlob } from "@/lib/api";
import { installLiquidGlass } from "@/lib/liquidGlass";
import { EASE_OUT, SPRING } from "@/lib/motion";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { analyse, sourceTextFor, uid } from "@/lib/brief/engine";
import { copyText, downloadBlob, downloadFile, toExportPayload, toMarkdown, toPlainText } from "@/lib/brief/exportBrief";
import { SECTION_IDS, type SectionId } from "@/lib/brief/sections";
import { SAMPLES } from "@/lib/brief/samples";
import type { Brief, BriefPoint, ChecklistItem, ClientQuestion, Label } from "@/lib/brief/types";
import AmbientBackdrop from "@/components/brief/AmbientBackdrop";
import SourcePane from "@/components/brief/SourcePane";
import PointCard from "@/components/brief/PointCard";
import ChecklistPanel from "@/components/brief/ChecklistPanel";
import QuestionsPanel from "@/components/brief/QuestionsPanel";
import EmptyState from "@/components/brief/EmptyState";
import ReplyPanel from "@/components/brief/ReplyPanel";
import NotionExportDialog from "@/components/brief/NotionExportDialog";
import LibrarySheet from "@/components/brief/LibrarySheet";
import CalendarDeadlineDialog from "@/components/brief/CalendarDeadlineDialog";
import ThemeToggle from "@/components/brief/ThemeToggle";
import ProgressRail from "@/components/brief/ProgressRail";
import Reveal from "@/components/brief/Reveal";
import CommandPalette from "@/components/brief/CommandPalette";
import { loadLibrary, saveLibrary, upsert } from "@/lib/brief/library";
import { LABEL_META, LABEL_ORDER } from "@/components/brief/labels";

const STORAGE = "briefready:v1";
const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent);

type MobileView = "request" | "brief";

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

const MOBILE_PANE_VARIANTS: Variants = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 28 }),
  center: { opacity: 1, x: 0, transition: { duration: 0.28, ease: EASE_OUT } },
  exit: (dir: number) => ({ opacity: 0, x: dir * -20, transition: { duration: 0.14, ease: "easeIn" } }),
};

function isTextField(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT" ||
      target.isContentEditable)
  );
}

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
  const [copied, setCopied] = useState<"md" | "plain" | null>(null);
  const [activeSection, setActiveSection] = useState<SectionId>("sec-confirmed");
  const [scrolled, setScrolled] = useState(false);
  const [toolbarCollapsed, setToolbarCollapsed] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  // Mobile workspace: only one pane is mounted at a time below the lg breakpoint.
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const [mobileView, setMobileView] = useState<MobileView>(() => (initial.brief ? "brief" : "request"));
  const [viewDir, setViewDir] = useState(1);
  const [dockHidden, setDockHidden] = useState(false);

  const copyTimer = useRef<number | null>(null);
  const dockTimer = useRef<number | null>(null);
  const briefScrollRef = useRef<HTMLElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const navScrollRef = useRef<HTMLElement>(null);
  const lastScrollTopRef = useRef(0);

  // While a section jump is animating we drive the toolbar state ourselves and
  // ignore the scroll-spy's "scrolled down / up" heuristics, so its corrective
  // alignment nudges can't flip the toolbar mid-flight.
  const jumpLockRef = useRef(false);
  const jumpTimerRef = useRef<number | null>(null);
  const jumpSeqRef = useRef(0);

  const lockJump = (ms = 2600) => {
    jumpLockRef.current = true;
    if (jumpTimerRef.current) window.clearTimeout(jumpTimerRef.current);
    jumpTimerRef.current = window.setTimeout(() => {
      jumpLockRef.current = false;
      jumpTimerRef.current = null;
    }, ms);
  };

  const releaseJump = (seq?: number) => {
    if (seq !== undefined && seq !== jumpSeqRef.current) return;
    jumpLockRef.current = false;
    if (jumpTimerRef.current) {
      window.clearTimeout(jumpTimerRef.current);
      jumpTimerRef.current = null;
    }
  };

  // Smoothed 0→1 progress drives the ambient parallax and the progress rail.
  // On mobile the brief pane isn't the scroller (the window is), so track the window instead.
  const { scrollYProgress } = useScroll({
    container: isDesktop ? briefScrollRef : undefined,
    offset: ["start start", "end end"],
  });
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 140, damping: 32, restDelta: 0.001 });

  const briefKey = brief ? `${brief.id ?? "brief"}:${brief.analysedAt}` : "empty";
  const hasBrief = Boolean(brief);

  // Pointer-reactive specular sheen for every glass surface.
  useEffect(() => installLiquidGlass(), []);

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

  // A new analysis or opening another brief should always start at the top.
  useLayoutEffect(() => {
    const scroller = briefScrollRef.current;
    if (scroller) scroller.scrollTop = 0;
    lastScrollTopRef.current = 0;
    jumpSeqRef.current += 1;
    releaseJump();
    setScrolled(false);
    setToolbarCollapsed(false);
    setActiveSection("sec-confirmed");
    if (typeof window !== "undefined" && !window.matchMedia("(min-width: 1024px)").matches) {
      window.scrollTo({ top: 0 });
    }
  }, [briefKey]);

  // Switching mobile workspace tabs starts the new pane at the top of the page.
  useEffect(() => {
    if (isDesktop) return;
    window.scrollTo({ top: 0 });
    lastScrollTopRef.current = 0;
    setToolbarCollapsed(false);
  }, [mobileView, isDesktop]);

  // Keep the focused card or source quote in view — also right after a mobile pane swap.
  useEffect(() => {
    if (!selection) return;
    const domId = `${selection.target === "card" ? "card" : "src"}-${selection.id}`;
    const locate = () => {
      const el = document.getElementById(domId);
      if (!el) return false;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      return true;
    };
    if (locate()) return;
    // On mobile the target pane mounts after the outgoing pane's exit animation.
    const timer = window.setTimeout(locate, 280);
    return () => window.clearTimeout(timer);
  }, [selection, mobileView, isDesktop]);

  // Keep the active section link visible inside the horizontally scrolling nav row.
  useEffect(() => {
    if (!hasBrief || (!isDesktop && mobileView !== "brief")) return;
    const nav = navScrollRef.current;
    if (!nav) return;
    const target = nav.querySelector<HTMLElement>('[aria-current="location"]');
    if (!target) return;
    const navRect = nav.getBoundingClientRect();
    const rect = target.getBoundingClientRect();
    const pad = 16;
    if (rect.left < navRect.left + pad) {
      nav.scrollBy({ left: rect.left - navRect.left - pad, behavior: "smooth" });
    } else if (rect.right > navRect.right - pad) {
      nav.scrollBy({ left: rect.right - navRect.right + pad, behavior: "smooth" });
    }
  }, [activeSection, hasBrief, isDesktop, mobileView]);

  // Mobile window scroll-spy + toolbar auto-collapse (the brief pane scrolls the window there).
  useEffect(() => {
    if (isDesktop || mobileView !== "brief" || !hasBrief) return;
    let frame = 0;
    lastScrollTopRef.current = window.scrollY;
    const compute = () => {
      frame = 0;
      const top = window.scrollY;
      const delta = top - lastScrollTopRef.current;
      lastScrollTopRef.current = top;
      setScrolled((prev) => {
        const next = top > 8;
        return prev === next ? prev : next;
      });
      if (!jumpLockRef.current) {
        if (Math.abs(delta) > 4) {
          const collapse = delta > 0 && top > 180;
          setToolbarCollapsed((prev) => (prev === collapse ? prev : collapse));
        } else if (top <= 48) {
          setToolbarCollapsed(false);
        }
      }
      let current: SectionId = SECTION_IDS[0];
      // Measure from the bottom of the sticky header + toolbar so the section
      // sitting right under the toolbar counts as the one being read.
      const threshold = (toolbarRef.current?.getBoundingClientRect().bottom ?? 150) + 48;
      for (const id of SECTION_IDS) {
        const el = document.getElementById(id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= threshold) current = id;
      }
      if (window.innerHeight + top >= document.documentElement.scrollHeight - 4) {
        current = SECTION_IDS[SECTION_IDS.length - 1];
      }
      setActiveSection((prev) => (prev === current ? prev : current));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(compute);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [isDesktop, mobileView, hasBrief, briefKey]);

  // Thumb dock retreats while typing on mobile, and returns shortly after blur
  // (the delay keeps the tapped dock button clickable while the field blurs).
  useEffect(() => {
    if (isDesktop) {
      setDockHidden(false);
      return;
    }
    const clearTimer = () => {
      if (dockTimer.current) {
        window.clearTimeout(dockTimer.current);
        dockTimer.current = null;
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && target.closest(".mobile-dock")) {
        clearTimer();
        setDockHidden(false);
        return;
      }
      if (isTextField(target)) {
        clearTimer();
        setDockHidden(true);
      }
    };
    const onFocusOut = (event: FocusEvent) => {
      if (!isTextField(event.target)) return;
      clearTimer();
      dockTimer.current = window.setTimeout(() => {
        dockTimer.current = null;
        setDockHidden(false);
      }, 180);
    };
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      clearTimer();
    };
  }, [isDesktop]);

  // Global ⌘K / Ctrl+K opens the command palette.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(
    () => () => {
      if (copyTimer.current) window.clearTimeout(copyTimer.current);
      if (jumpTimerRef.current) window.clearTimeout(jumpTimerRef.current);
    },
    [],
  );

  const changeView = (next: MobileView) => {
    if (next === mobileView) return;
    setViewDir(next === "brief" ? 1 : -1);
    setMobileView(next);
  };

  const runAnalysis = (text = request, keepIdentity = true) => {
    if (text.trim().length < 3) {
      toast.error("Paste a client request first.");
      return;
    }
    const fresh = analyse(text);
    // Re-analysing the same project keeps its identity (library entry, Notion row).
    const b =
      brief && keepIdentity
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
    setCopied(null);
    setToolbarCollapsed(false);
    changeView("brief");
    const c = (l: Label) => b.points.filter((p) => p.label === l).length;
    toast.success(`Brief drafted: ${c("confirmed")} confirmed · ${c("unclear")} unclear · ${c("missing")} missing`);
  };

  const tryExample = () => {
    setRequest(SAMPLES[0].text);
    runAnalysis(SAMPLES[0].text, false);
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
    setCopied(null);
    setSelection(null);
    setToolbarCollapsed(false);
    changeView("request");
  };

  const focusRequestInput = (delay: number) => {
    window.setTimeout(() => {
      const el = document.querySelector<HTMLTextAreaElement>('[data-testid="request-input-textarea"]');
      if (!el) return;
      el.focus({ preventScroll: true });
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, delay);
  };

  const editRequest = () => {
    if (brief) setRequest(brief.request);
    setMode("edit");
    if (isDesktop) {
      focusRequestInput(0);
    } else {
      const delay = mobileView === "request" ? 60 : 320;
      changeView("request");
      focusRequestInput(delay);
    }
  };

  const copy = (kind: "md" | "plain") => {
    if (!brief) return;
    copyText(kind === "md" ? toMarkdown(brief) : toPlainText(brief))
      .then(() => {
        toast.success(kind === "md" ? "Brief copied as Markdown" : "Brief copied as plain text");
        setCopied(kind);
        if (copyTimer.current) window.clearTimeout(copyTimer.current);
        copyTimer.current = window.setTimeout(() => setCopied(null), 1600);
      })
      .catch(() => toast.error("Copy blocked by the browser"));
  };

  const pdf = useMutation({
    mutationFn: (b: Brief) => apiPostBlob("/export/pdf", toExportPayload(b)),
    onSuccess: (blob, b) => {
      const slug =
        b.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "brief";
      downloadBlob(`${slug}.pdf`, blob);
      toast.success("PDF scope document downloaded");
    },
    onError: () => toast.error("PDF export failed. Try again, or copy the brief as Markdown."),
  });

  const downloadMarkdown = () => {
    if (brief) downloadFile("brief.md", toMarkdown(brief));
  };

  // Smooth scrolling moves the page while the toolbar collapses and reveals rise into
  // place, so after a jump settles we nudge the target back under the sticky toolbar.
  const alignToSection = (id: SectionId) => {
    const el = document.getElementById(id);
    if (!el) return;
    const desktop = window.matchMedia("(min-width: 1024px)").matches;
    const gap = 16;
    if (desktop) {
      const scroller = briefScrollRef.current;
      if (!scroller) return;
      const scrollerTop = scroller.getBoundingClientRect().top;
      const stickyBottom = Math.max(toolbarRef.current?.getBoundingClientRect().bottom ?? scrollerTop, scrollerTop);
      const delta = el.getBoundingClientRect().top - (stickyBottom + gap);
      if (Math.abs(delta) > 6) scroller.scrollBy({ top: delta, behavior: "auto" });
    } else {
      const stickyBottom = toolbarRef.current?.getBoundingClientRect().bottom ?? 0;
      const delta = el.getBoundingClientRect().top - (stickyBottom + gap);
      if (Math.abs(delta) > 6) window.scrollBy({ top: delta, behavior: "auto" });
    }
  };

  const settleSection = (id: SectionId, seq: number) => {
    const position = () =>
      window.matchMedia("(min-width: 1024px)").matches
        ? (briefScrollRef.current?.scrollTop ?? 0)
        : window.scrollY;
    const chromeBottom = () => toolbarRef.current?.getBoundingClientRect().bottom ?? 0;
    let lastPos = Number.NaN;
    let lastChrome = Number.NaN;
    let stable = 0;
    let tries = 0;

    // Align once motion has stopped, then re-check while the toolbar's own
    // height transition finishes; the lock is released only when nothing moved.
    const finish = (attempt: number) => {
      window.setTimeout(
        () => {
          if (seq !== jumpSeqRef.current) return;
          const beforePos = position();
          const beforeChrome = chromeBottom();
          alignToSection(id);
          const moved = Math.abs(position() - beforePos) > 2 || Math.abs(chromeBottom() - beforeChrome) > 1;
          if (moved && attempt < 3) {
            finish(attempt + 1);
            return;
          }
          releaseJump(seq);
        },
        attempt === 0 ? 0 : 240,
      );
    };

    const tick = () => {
      if (seq !== jumpSeqRef.current) return;
      const pos = position();
      const chrome = chromeBottom();
      if (Math.abs(pos - lastPos) < 1 && Math.abs(chrome - lastChrome) < 1) stable += 1;
      else stable = 0;
      lastPos = pos;
      lastChrome = chrome;
      tries += 1;
      if (stable >= 3 || tries >= 30) {
        finish(0);
        return;
      }
      window.setTimeout(tick, 70);
    };
    window.setTimeout(tick, 80);
  };

  const jumpToSection = (id: SectionId) => {
    const desktop = window.matchMedia("(min-width: 1024px)").matches;
    const seq = ++jumpSeqRef.current;
    // Far jumps read better with the compact toolbar; a jump back to the first
    // section restores the full toolbar. The scroll-spy stays out of the way
    // until the alignment below has settled.
    lockJump(desktop || mobileView === "brief" ? 2600 : 3600);
    setActiveSection(id);
    setToolbarCollapsed(id !== SECTION_IDS[0]);
    const run = () => {
      const scroller = briefScrollRef.current;
      if (scroller && desktop) {
        const el = document.getElementById(id);
        if (!el) return;
        const scrollerRect = scroller.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();
        const offset = (toolbarRef.current?.offsetHeight ?? 104) + 14;
        const top = scroller.scrollTop + (elRect.top - scrollerRect.top) - offset;
        scroller.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      } else {
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      settleSection(id, seq);
    };
    if (desktop || mobileView === "brief") {
      window.requestAnimationFrame(run);
    } else {
      changeView("brief");
      window.setTimeout(run, 330);
    }
  };

  const scrollToSection = (id: SectionId, e?: MouseEvent<HTMLAnchorElement>) => {
    e?.preventDefault();
    jumpToSection(id);
  };

  const handleBriefScroll = (e: UIEvent<HTMLElement>) => {
    const scroller = e.currentTarget;
    const top = scroller.scrollTop;
    const nextScrolled = top > 8;
    setScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));

    // Scroll-driven toolbar: the section jump row tucks away while reading down
    // and slides back as soon as the user scrolls up or returns to the top.
    const delta = top - lastScrollTopRef.current;
    lastScrollTopRef.current = top;
    if (!jumpLockRef.current) {
      if (Math.abs(delta) > 4) {
        const collapse = delta > 0 && top > 140;
        setToolbarCollapsed((prev) => (prev === collapse ? prev : collapse));
      } else if (top <= 40) {
        setToolbarCollapsed(false);
      }
    }

    if (typeof window === "undefined" || !window.matchMedia("(min-width: 1024px)").matches) return;
    const scrollerTop = scroller.getBoundingClientRect().top;
    const threshold = (toolbarRef.current?.offsetHeight ?? 104) + 48;
    let current: SectionId = SECTION_IDS[0];
    for (const id of SECTION_IDS) {
      const el = document.getElementById(id);
      if (!el) continue;
      if (el.getBoundingClientRect().top - scrollerTop <= threshold) current = id;
    }
    if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4) {
      current = SECTION_IDS[SECTION_IDS.length - 1];
    }
    setActiveSection((prev) => (prev === current ? prev : current));
  };

  const navClass = (active: boolean) =>
    cn(
      "relative isolate flex shrink-0 items-center gap-1 rounded-full px-2 py-1 font-mono text-[10px] whitespace-nowrap transition-colors duration-200",
      active ? "text-ink" : "text-ink-muted hover:bg-surface/[0.055] hover:text-ink-soft",
    );

  const counts = Object.fromEntries(
    LABEL_ORDER.map((l) => [l, brief?.points.filter((p) => p.label === l).length ?? 0]),
  ) as Record<Label, number>;
  const doneChecklist = brief ? brief.checklist.filter((i) => i.done).length : 0;
  const openQuestions = brief ? brief.questions.filter((q) => !q.answered).length : 0;
  const activeSectionIndex = SECTION_IDS.indexOf(activeSection);

  const sourcePaneEl = (
    <SourcePane
      request={request}
      onRequestChange={setRequest}
      mode={mode}
      brief={brief}
      selectedId={selection?.id ?? null}
      onSelect={(id) => {
        setSelection({ id, target: "card", tick: Date.now() });
        changeView("brief");
      }}
      onAnalyse={() => runAnalysis()}
      onEdit={() => {
        if (brief) setRequest(brief.request);
        setMode("edit");
        changeView("request");
      }}
    />
  );

  const briefPaneEl = (
    <section
      ref={briefScrollRef}
      onScroll={handleBriefScroll}
      data-testid="brief-pane"
      aria-label="Draft brief"
      className="glass-panel brief-pane scroll-slim relative min-w-0 flex-1 rounded-2xl lg:min-h-0 lg:overflow-y-auto"
    >
      <AnimatePresence mode="wait" initial={false}>
        {!brief ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6, transition: { duration: 0.12 } }}
            transition={{ duration: 0.34, ease: EASE_OUT }}
            className="flex min-h-full flex-col"
          >
            <EmptyState progress={smoothProgress} onTryExample={tryExample} />
          </motion.div>
        ) : (
          <motion.div
            key={brief.analysedAt}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6, transition: { duration: 0.12 } }}
            transition={{ duration: 0.34, ease: EASE_OUT }}
          >
            <LayoutGroup>
              {/* Sticky command strip: title, actions and section jump links */}
              <div ref={toolbarRef} className={cn("glass-toolbar brief-toolbar z-30", scrolled && "is-scrolled")}>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-2 px-4 pt-3 pb-2.5 lg:px-5 lg:pr-12 xl:flex-nowrap">
                  <Input
                    value={brief.title}
                    onChange={(e) => patchBrief({ title: e.target.value })}
                    data-testid="brief-title-input"
                    aria-label="Brief title"
                    className="h-9 min-w-[140px] flex-1 border-transparent bg-transparent px-2 font-heading text-[17px] font-bold tracking-tight text-ink shadow-none hover:border-line/[0.1] hover:bg-surface/[0.03] focus-visible:border-primary/45 focus-visible:bg-surface/[0.04] sm:text-lg"
                  />
                  <div className="no-scrollbar -mx-1 flex w-full items-center gap-1 overflow-x-auto px-1 pb-0.5 xl:mx-0 xl:w-auto xl:gap-1.5 xl:overflow-visible xl:px-0 xl:pb-0">
                    <Button
                      size="sm"
                      onClick={() => copy("md")}
                      data-testid="copy-markdown-button"
                      aria-label="Copy brief (Markdown)"
                      title="Copy brief as Markdown"
                      className="h-9 shrink-0 gap-1.5 px-3 xl:px-3.5"
                    >
                      <motion.span
                        key={copied === "md" ? "done" : "copy"}
                        initial={{ scale: 0.5, opacity: 0, rotate: -25 }}
                        animate={{ scale: 1, opacity: 1, rotate: 0 }}
                        transition={{ duration: 0.2 }}
                        className="inline-flex"
                      >
                        {copied === "md" ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                      </motion.span>
                      <span>{copied === "md" ? "Copied" : "Copy brief"}</span>
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="secondary"
                      onClick={() => copy("plain")}
                      data-testid="copy-plaintext-button"
                      aria-label="Copy plain text"
                      title="Copy plain text"
                      className="size-9 shrink-0"
                    >
                      <motion.span
                        key={copied === "plain" ? "done" : "copy"}
                        initial={{ scale: 0.5, opacity: 0, rotate: -25 }}
                        animate={{ scale: 1, opacity: 1, rotate: 0 }}
                        transition={{ duration: 0.2 }}
                        className="inline-flex"
                      >
                        {copied === "plain" ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                      </motion.span>
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => pdf.mutate(brief)}
                      disabled={pdf.isPending}
                      data-testid="export-pdf-button"
                      title="Export brief as PDF"
                      className="h-9 shrink-0 px-3"
                    >
                      {pdf.isPending ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <FileText className="size-3.5" />
                      )}{" "}
                      PDF
                    </Button>
                    <NotionExportDialog
                      brief={brief}
                      onBoardSaved={(notionRowId, notionRowUrl) => patchBrief({ notionRowId, notionRowUrl })}
                    />
                    <CalendarDeadlineDialog
                      brief={brief}
                      onSaved={(calendarEventId, calendarEventUrl) =>
                        patchBrief({ calendarEventId, calendarEventUrl })
                      }
                    />
                    <Button
                      size="icon-sm"
                      variant="secondary"
                      onClick={downloadMarkdown}
                      data-testid="download-brief-md-button"
                      aria-label="Download .md"
                      title="Download Markdown file"
                      className="size-9 shrink-0"
                    >
                      <FileDown className="size-3.5" />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      onClick={() => runAnalysis(brief.request)}
                      data-testid="reanalyse-button"
                      aria-label="Re-run rules"
                      title="Re-run rules"
                      className="size-9 shrink-0 text-ink-muted hover:text-ink"
                    >
                      <RotateCcw className="size-3.5" />
                    </Button>
                  </div>
                </div>

                <div
                  className="toolbar-row"
                  data-collapsed={toolbarCollapsed}
                  aria-hidden={toolbarCollapsed || undefined}
                  inert={toolbarCollapsed ? true : undefined}
                >
                  <div className="toolbar-row-inner">
                    <nav
                      ref={navScrollRef}
                      aria-label="Brief sections"
                      className="no-scrollbar flex items-center gap-1 overflow-x-auto px-4 pb-2.5 lg:px-5 lg:pr-12"
                    >
                      <div data-testid="brief-stats" className="flex shrink-0 items-center gap-1">
                        {LABEL_ORDER.map((l, index) => {
                          const id = `sec-${l}` as SectionId;
                          const active = activeSection === id;
                          const passed = hasBrief && activeSectionIndex >= index;
                          return (
                            <a
                              key={l}
                              href={`#${id}`}
                              onClick={(e) => scrollToSection(id, e)}
                              data-testid={`stat-${l}`}
                              data-passed={passed || undefined}
                              aria-current={active ? "location" : undefined}
                              className={cn(
                                "stat-chip relative flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 font-mono text-[10px] whitespace-nowrap transition-[opacity,filter,box-shadow,transform] duration-200",
                                LABEL_META[l].chip,
                                active
                                  ? "brightness-110 ring-1 ring-primary/60 ring-offset-2 ring-offset-background"
                                  : "opacity-80 hover:-translate-y-px hover:opacity-100",
                              )}
                            >
                              <span className={cn("size-1.5 rounded-full", LABEL_META[l].dot)} />
                              <span key={counts[l]} className="count-pop font-semibold tabular-nums">
                                {counts[l]}
                              </span>
                              {LABEL_META[l].name}
                            </a>
                          );
                        })}
                      </div>

                      <span className="mx-1 h-4 w-px shrink-0 bg-line/[0.1]" />

                      <div className="flex shrink-0 items-center gap-0.5">
                        <a
                          href="#sec-checklist"
                          onClick={(e) => scrollToSection("sec-checklist", e)}
                          data-testid="nav-checklist"
                          aria-current={activeSection === "sec-checklist" ? "location" : undefined}
                          className={navClass(activeSection === "sec-checklist")}
                        >
                          {activeSection === "sec-checklist" && (
                            <motion.span
                              layoutId="nav-active-pill"
                              className="nav-active-pill absolute inset-0 -z-10 rounded-full"
                              transition={SPRING}
                            />
                          )}
                          <ListChecks className="size-3" /> Checklist
                          <span className="text-ink-faint">
                            {doneChecklist}/{brief.checklist.length}
                          </span>
                        </a>
                        <a
                          href="#sec-questions"
                          onClick={(e) => scrollToSection("sec-questions", e)}
                          data-testid="nav-questions"
                          aria-current={activeSection === "sec-questions" ? "location" : undefined}
                          className={navClass(activeSection === "sec-questions")}
                        >
                          {activeSection === "sec-questions" && (
                            <motion.span
                              layoutId="nav-active-pill"
                              className="nav-active-pill absolute inset-0 -z-10 rounded-full"
                              transition={SPRING}
                            />
                          )}
                          <MessageCircleQuestion className="size-3" /> Questions
                          <span className="text-ink-faint">
                            {openQuestions}/{brief.questions.length}
                          </span>
                        </a>
                        <a
                          href="#sec-reply"
                          onClick={(e) => scrollToSection("sec-reply", e)}
                          data-testid="nav-reply"
                          aria-current={activeSection === "sec-reply" ? "location" : undefined}
                          className={navClass(activeSection === "sec-reply")}
                        >
                          {activeSection === "sec-reply" && (
                            <motion.span
                              layoutId="nav-active-pill"
                              className="nav-active-pill absolute inset-0 -z-10 rounded-full"
                              transition={SPRING}
                            />
                          )}
                          <MailOpen className="size-3" /> Reply
                        </a>
                      </div>
                    </nav>
                  </div>
                </div>
              </div>

              <div className="brief-content flex flex-col gap-7 px-4 py-5 lg:px-6 lg:py-6 lg:pr-12">
                <Reveal
                  as="figure"
                  delay={40}
                  data-testid="brief-original-quote"
                  className="relative overflow-hidden rounded-2xl border border-line/[0.07] border-l-2 border-l-primary/70 bg-primary/[0.06] p-4 shadow-[inset_0_1px_0_var(--pill-highlight)] lg:p-5"
                >
                  <Quote
                    className="pointer-events-none absolute -top-1 right-4 size-16 rotate-6 text-primary/[0.07]"
                    aria-hidden="true"
                  />
                  <figcaption className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted">
                    <Quote className="size-3.5 text-primary" /> Original request, quoted
                  </figcaption>
                  <blockquote className="relative font-mono text-[13px] leading-relaxed whitespace-pre-wrap text-ink-soft">
                    “{brief.request}”
                  </blockquote>
                </Reveal>

                {LABEL_ORDER.map((l, idx) => {
                  const pts = brief.points.filter((p) => p.label === l);
                  return (
                    <Reveal
                      key={l}
                      as="section"
                      id={`sec-${l}`}
                      data-testid={`section-${l}`}
                      delay={70 + idx * 45}
                      className="scroll-mt-24"
                    >
                      <div className="mb-3 flex items-center gap-2.5">
                        <span className="flex size-6 shrink-0 items-center justify-center rounded-lg border border-line/[0.08] bg-surface/[0.04]">
                          <span className={cn("size-2 rounded-full", LABEL_META[l].dot)} />
                        </span>
                        <h3 className="font-heading text-[17px] font-semibold tracking-tight text-ink">
                          {LABEL_META[l].section}
                        </h3>
                        <span className="rounded-full border border-line/[0.08] bg-surface/[0.03] px-2 py-0.5 font-mono text-[10.5px] text-ink-muted">
                          {pts.length}
                        </span>
                        <span className="ml-2 hidden h-px flex-1 bg-gradient-to-r from-line/[0.12] to-transparent sm:block" />
                      </div>
                      {pts.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-line/[0.1] bg-surface/[0.015] px-3.5 py-3 text-sm text-ink-muted">
                          None.
                        </p>
                      ) : (
                        <div className="points-grid">
                          <AnimatePresence initial={false}>
                            {pts.map((p) => (
                              <PointCard
                                key={p.id}
                                point={p}
                                sourceText={sourceTextFor(brief, p)}
                                selected={selection?.id === p.id}
                                onLocate={() => {
                                  setSelection({ id: p.id, target: "source", tick: Date.now() });
                                  changeView("request");
                                }}
                                onChange={(patch) => updatePoint(p.id, patch)}
                                onDelete={() => deletePoint(p.id)}
                              />
                            ))}
                          </AnimatePresence>
                        </div>
                      )}
                    </Reveal>
                  );
                })}

                <Reveal delay={250}>
                  <Button
                    variant="outline"
                    onClick={addPoint}
                    data-testid="add-point-button"
                    className="border-dashed border-line/[0.14] bg-transparent text-ink-soft hover:bg-surface/[0.05]"
                  >
                    <Plus className="size-4" /> Add a point
                  </Button>
                </Reveal>

                <Reveal delay={290}>
                  <ChecklistPanel
                    items={brief.checklist}
                    points={brief.points}
                    onChange={(checklist: ChecklistItem[]) => patchBrief({ checklist })}
                  />
                </Reveal>

                <Reveal delay={330}>
                  <QuestionsPanel
                    brief={brief}
                    onChange={(questions: ClientQuestion[]) => patchBrief({ questions })}
                  />
                </Reveal>

                <Reveal delay={370}>
                  <ReplyPanel
                    brief={brief}
                    onApply={(b) => setBrief({ ...b, updatedAt: new Date().toISOString() })}
                    selectedId={selection?.id ?? null}
                    onSelect={(id) => setSelection({ id, target: "card", tick: Date.now() })}
                  />
                </Reveal>

                <Reveal delay={410} className="glass-inset flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
                  <div>
                    <p className="font-heading text-sm font-semibold text-ink">
                      Done editing? Send it back to the client.
                    </p>
                    <p className="mt-0.5 font-mono text-[10.5px] text-ink-muted">
                      Everything is saved locally as you type.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" onClick={() => copy("md")} data-testid="copy-markdown-bottom-button">
                      {copied === "md" ? <Check className="size-4" /> : <Copy className="size-4" />} Copy full brief
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => pdf.mutate(brief)}
                      disabled={pdf.isPending}
                      data-testid="export-pdf-bottom-button"
                    >
                      {pdf.isPending ? <Loader2 className="size-4 animate-spin" /> : <FileText className="size-4" />} PDF
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={downloadMarkdown}
                      data-testid="download-brief-md-bottom-button"
                    >
                      <Download className="size-4" /> .md
                    </Button>
                  </div>
                </Reveal>
              </div>
            </LayoutGroup>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );

  const dock = (
    <div className={cn("mobile-dock lg:hidden", dockHidden && "is-hidden")} data-testid="mobile-dock">
      <div className="mobile-dock-inner">
        {mobileView === "request" ? (
          <>
            <Button
              variant="outline"
              onClick={tryExample}
              data-testid="mobile-try-example-button"
              className="h-10 shrink-0 rounded-xl px-3 text-[12.5px]"
            >
              <Sparkles className="size-3.5 text-primary" /> Example
            </Button>
            <Button
              onClick={() => runAnalysis()}
              disabled={request.trim().length < 3}
              data-testid="mobile-analyze-button"
              className="analyze-cta h-10 min-w-0 flex-1 rounded-xl px-4 text-[13.5px] font-semibold"
            >
              <ScanSearch className="size-4" /> Analyse &amp; draft brief
            </Button>
          </>
        ) : brief ? (
          <>
            <Button
              variant="ghost"
              onClick={editRequest}
              data-testid="mobile-edit-request-button"
              className="h-10 shrink-0 rounded-xl px-3 text-[12.5px]"
            >
              <PencilLine className="size-3.5" /> Edit
            </Button>
            <Button
              onClick={() => copy("md")}
              data-testid="mobile-copy-brief-button"
              className="h-10 min-w-0 flex-1 rounded-xl px-4 text-[13.5px] font-semibold"
            >
              {copied === "md" ? <Check className="size-4" /> : <Copy className="size-4" />}{" "}
              {copied === "md" ? "Copied" : "Copy brief"}
            </Button>
            <Button
              variant="secondary"
              size="icon"
              onClick={() => pdf.mutate(brief)}
              disabled={pdf.isPending}
              data-testid="mobile-export-pdf-button"
              aria-label="Export brief as PDF"
              title="Export PDF"
              className="size-10 shrink-0 rounded-xl"
            >
              {pdf.isPending ? <Loader2 className="size-4 animate-spin" /> : <FileText className="size-4" />}
            </Button>
          </>
        ) : (
          <Button variant="outline" onClick={() => changeView("request")} className="h-10 flex-1 rounded-xl">
            Write a client request
          </Button>
        )}
      </div>
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative isolate flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground lg:h-dvh lg:overflow-hidden">
        <AmbientBackdrop progress={smoothProgress} />

        <header className="glass-chrome sticky top-0 z-40 shrink-0 lg:static">
          <div className="mx-auto flex h-14 w-full max-w-[1560px] items-center justify-between gap-2 px-3 sm:gap-3 sm:px-5 lg:h-[58px] lg:px-6">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3" data-testid="brand">
              <span
                className="brand-mark relative flex size-8 shrink-0 items-center justify-center rounded-xl border border-primary/25"
                aria-hidden="true"
              >
                <span className="relative flex size-2.5">
                  <span className="radar-ping absolute inline-flex size-full rounded-full bg-primary" />
                  <span className="relative inline-flex size-2.5 rounded-full bg-primary shadow-[0_0_10px_var(--primary)]" />
                </span>
              </span>
              <div className="flex min-w-0 flex-col">
                <span className="font-heading text-[19px] leading-none font-bold tracking-tight text-ink">
                  Brief<span className="text-primary">Ready</span>
                </span>
                <span className="mt-1 hidden truncate font-mono text-[9.5px] tracking-wide text-ink-muted xl:block">
                  Turn vague requests into clear, editable briefs
                </span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <AnimatePresence initial={false}>
                {brief && (
                  <motion.span
                    initial={{ opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 6 }}
                    transition={{ duration: 0.22 }}
                    className="hidden items-center gap-1.5 rounded-full border border-line/[0.08] bg-surface/[0.03] px-2.5 py-1 font-mono text-[10px] text-ink-muted md:inline-flex"
                  >
                    <CheckCircle2 className="size-3 text-primary/80" /> Saved locally
                  </motion.span>
                )}
              </AnimatePresence>

              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                data-testid="command-open-button"
                aria-label="Open command palette"
                title={`Command palette (${IS_MAC ? "⌘K" : "Ctrl K"})`}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-line/[0.08] bg-surface/[0.03] px-2 text-ink-muted transition-colors duration-200 hover:border-line/[0.16] hover:bg-surface/[0.07] hover:text-ink sm:px-2.5"
              >
                <Search className="size-3.5" aria-hidden="true" />
                <span className="hidden text-[11px] font-medium md:inline">Commands</span>
                <kbd className="hidden items-center rounded-md border border-line/[0.1] bg-surface/[0.05] px-1.5 py-0.5 font-mono text-[9.5px] leading-none text-ink-faint lg:inline-flex">
                  {IS_MAC ? "⌘K" : "Ctrl K"}
                </kbd>
              </button>

              <ThemeToggle />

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
                  changeView("brief");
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
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={reset}
                  data-testid="new-brief-button"
                  aria-label="New brief"
                  title="New brief"
                  className="rounded-full border border-line/[0.07] bg-surface/[0.03] px-2.5 text-ink-soft hover:border-line/[0.14] hover:bg-surface/[0.07] sm:px-3"
                >
                  <FilePlus2 className="size-4" /> <span className="hidden sm:inline">New brief</span>
                </Button>
              )}
            </div>
          </div>

          {/* Mobile workspace switcher: Request ⇄ Brief */}
          <div className="px-3 pb-2 lg:hidden">
            <div
              role="tablist"
              aria-label="Workspace"
              data-testid="mobile-workspace-switch"
              className="mobile-view-switch glass-inset flex h-9 items-center gap-1 rounded-xl p-0.5"
            >
              {(["request", "brief"] as const).map((view) => {
                const active = mobileView === view;
                const Icon = view === "request" ? PencilLine : FileText;
                return (
                  <button
                    key={view}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-controls="workspace-panel"
                    onClick={() => changeView(view)}
                    data-testid={`mobile-tab-${view}`}
                    className="workspace-tab"
                  >
                    {active && (
                      <motion.span
                        layoutId="workspace-tab-thumb"
                        className="workspace-tab-thumb"
                        transition={SPRING}
                      />
                    )}
                    <Icon className="size-3.5" aria-hidden="true" />
                    <span>{view === "request" ? "Request" : "Brief"}</span>
                    {view === "brief" && brief && <span className="workspace-badge">{brief.points.length}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </header>

        <main className="relative z-10 mx-auto flex w-full max-w-[1560px] flex-1 flex-col gap-4 p-3 pb-24 sm:p-4 sm:pb-24 lg:min-h-0 lg:flex-row lg:gap-5 lg:px-6 lg:py-4">
          {isDesktop ? (
            <LayoutGroup>
              <div className="flex lg:min-h-0 lg:w-[38%] lg:min-w-[360px] lg:max-w-[540px] lg:shrink-0 lg:flex-col">
                {sourcePaneEl}
              </div>
              <div className="relative flex min-h-0 min-w-0 flex-1">
                {briefPaneEl}
                {brief && (
                  <ProgressRail activeSection={activeSection} progress={smoothProgress} onJump={jumpToSection} />
                )}
              </div>
            </LayoutGroup>
          ) : (
            <AnimatePresence mode="wait" initial={false} custom={viewDir}>
              {mobileView === "request" ? (
                <motion.div
                  key="request"
                  id="workspace-panel"
                  role="tabpanel"
                  aria-label="Client request"
                  custom={viewDir}
                  variants={MOBILE_PANE_VARIANTS}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  className="flex min-h-0 min-w-0 flex-1 flex-col"
                >
                  {sourcePaneEl}
                </motion.div>
              ) : (
                <motion.div
                  key="brief"
                  id="workspace-panel"
                  role="tabpanel"
                  aria-label="Draft brief"
                  custom={viewDir}
                  variants={MOBILE_PANE_VARIANTS}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  className="flex min-h-0 min-w-0 flex-1 flex-col"
                >
                  {briefPaneEl}
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </main>

        <footer className="relative z-10 mx-auto flex w-full max-w-[1560px] shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 pb-24 font-mono text-[10px] leading-relaxed text-ink-muted sm:px-5 lg:px-6 lg:pt-0 lg:pb-2.5">
          <span>BriefReady · deterministic rules, exact quotes, no silent invention.</span>
          <span className="hidden lg:inline">Pasted text is shown as plain text and never run as code.</span>
        </footer>

        {!isDesktop && dock}

        <CommandPalette
          open={commandOpen}
          onOpenChange={setCommandOpen}
          hasBrief={hasBrief}
          onNewBrief={reset}
          onTryExample={tryExample}
          onEditRequest={editRequest}
          onCopyMarkdown={() => copy("md")}
          onCopyPlain={() => copy("plain")}
          onDownloadMarkdown={downloadMarkdown}
          onExportPdf={() => {
            if (brief) pdf.mutate(brief);
          }}
          onOpenLibrary={() => setLibraryOpen(true)}
          onJump={jumpToSection}
        />

        <Toaster richColors />
      </div>
    </MotionConfig>
  );
}
