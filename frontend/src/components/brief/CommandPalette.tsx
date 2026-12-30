import { useEffect, useId, useMemo, useState, type KeyboardEvent } from "react";
import { useTheme } from "next-themes";
import {
  CheckCircle2,
  CircleDot,
  Copy,
  FileDown,
  FilePlus2,
  FileText,
  FolderOpen,
  Layers,
  ListChecks,
  MailOpen,
  MessageCircleQuestion,
  Monitor,
  Moon,
  PencilLine,
  Search,
  Sparkles,
  Sun,
  TriangleAlert,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SECTION_IDS, SECTION_LABELS, SECTION_SHORT_LABELS, type SectionId } from "@/lib/brief/sections";
import { applyTheme, type ThemeChoice } from "@/lib/theme";

type Icon = typeof Sun;
type CommandGroup = "Actions" | "Jump to a section" | "Appearance";

interface CommandAction {
  id: string;
  group: CommandGroup;
  label: string;
  hint?: string;
  keywords?: string;
  icon: Icon;
  run: () => void;
}

const SECTION_ICONS: Record<SectionId, Icon> = {
  "sec-confirmed": CheckCircle2,
  "sec-unclear": CircleDot,
  "sec-missing": TriangleAlert,
  "sec-excluded": Layers,
  "sec-checklist": ListChecks,
  "sec-questions": MessageCircleQuestion,
  "sec-reply": MailOpen,
};

const GROUP_ORDER: CommandGroup[] = ["Actions", "Jump to a section", "Appearance"];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hasBrief: boolean;
  onNewBrief: () => void;
  onTryExample: () => void;
  onEditRequest: () => void;
  onCopyMarkdown: () => void;
  onCopyPlain: () => void;
  onDownloadMarkdown: () => void;
  onExportPdf: () => void;
  onOpenLibrary: () => void;
  onJump: (id: SectionId) => void;
}

export default function CommandPalette({
  open,
  onOpenChange,
  hasBrief,
  onNewBrief,
  onTryExample,
  onEditRequest,
  onCopyMarkdown,
  onCopyPlain,
  onDownloadMarkdown,
  onExportPdf,
  onOpenLibrary,
  onJump,
}: Props) {
  const { setTheme } = useTheme();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const listId = useId();

  const actions = useMemo<CommandAction[]>(() => {
    const list: CommandAction[] = [];

    if (hasBrief) {
      list.push(
        {
          id: "copy-markdown",
          group: "Actions",
          label: "Copy brief as Markdown",
          keywords: "clipboard md export",
          icon: Copy,
          run: onCopyMarkdown,
        },
        {
          id: "copy-plain",
          group: "Actions",
          label: "Copy brief as plain text",
          keywords: "clipboard text export",
          icon: Copy,
          run: onCopyPlain,
        },
        {
          id: "export-pdf",
          group: "Actions",
          label: "Export PDF scope document",
          keywords: "download print pdf",
          icon: FileText,
          run: onExportPdf,
        },
        {
          id: "download-md",
          group: "Actions",
          label: "Download Markdown file",
          keywords: "save md file",
          icon: FileDown,
          run: onDownloadMarkdown,
        },
        {
          id: "edit-request",
          group: "Actions",
          label: "Edit client request",
          keywords: "source paste input",
          icon: PencilLine,
          run: onEditRequest,
        },
        {
          id: "new-brief",
          group: "Actions",
          label: "New brief",
          keywords: "clear reset start",
          icon: FilePlus2,
          run: onNewBrief,
        },
      );
    } else {
      list.push(
        {
          id: "try-example",
          group: "Actions",
          label: "Try the example request",
          hint: "Build a modern website quickly",
          keywords: "sample demo draft",
          icon: Sparkles,
          run: onTryExample,
        },
        {
          id: "edit-request",
          group: "Actions",
          label: "Focus the client request box",
          keywords: "paste source write",
          icon: PencilLine,
          run: onEditRequest,
        },
      );
    }

    list.push({
      id: "open-library",
      group: "Actions",
      label: "Open saved briefs",
      keywords: "library history folder",
      icon: FolderOpen,
      run: onOpenLibrary,
    });

    if (hasBrief) {
      for (const id of SECTION_IDS) {
        list.push({
          id: `jump-${id}`,
          group: "Jump to a section",
          label: SECTION_LABELS[id],
          hint: SECTION_SHORT_LABELS[id],
          keywords: "section scroll go to",
          icon: SECTION_ICONS[id],
          run: () => onJump(id),
        });
      }
    }

    const themeActions: { choice: ThemeChoice; label: string; icon: Icon; keywords: string }[] = [
      { choice: "light", label: "Use light theme", icon: Sun, keywords: "appearance color colour mode white" },
      { choice: "dark", label: "Use dark theme", icon: Moon, keywords: "appearance color colour mode night" },
      { choice: "system", label: "Match system theme", icon: Monitor, keywords: "appearance color colour mode auto os" },
    ];
    for (const t of themeActions) {
      list.push({
        id: `theme-${t.choice}`,
        group: "Appearance",
        label: t.label,
        keywords: t.keywords,
        icon: t.icon,
        run: () => applyTheme(setTheme, t.choice, { x: window.innerWidth / 2, y: 120 }),
      });
    }

    return list;
  }, [
    hasBrief,
    onCopyMarkdown,
    onCopyPlain,
    onDownloadMarkdown,
    onEditRequest,
    onExportPdf,
    onJump,
    onNewBrief,
    onOpenLibrary,
    onTryExample,
    setTheme,
  ]);

  const normalized = query.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!normalized) return actions;
    return actions.filter((action) =>
      `${action.label} ${action.hint ?? ""} ${action.keywords ?? ""} ${action.group}`.toLowerCase().includes(normalized),
    );
  }, [actions, normalized]);

  const grouped = useMemo(() => {
    return GROUP_ORDER.map((group) => ({
      group,
      items: filtered.filter((action) => action.group === group),
    })).filter((section) => section.items.length > 0);
  }, [filtered]);

  const flatIndex = useMemo(() => new Map(filtered.map((action, index) => [action.id, index])), [filtered]);
  const safeActive = filtered.length ? Math.min(activeIndex, filtered.length - 1) : 0;

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [normalized]);

  useEffect(() => {
    if (!open) return;
    const active = filtered[safeActive];
    if (!active) return;
    document.getElementById(`cmd-item-${active.id}`)?.scrollIntoView({ block: "nearest" });
  }, [open, filtered, safeActive]);

  const runAction = (action: CommandAction) => {
    onOpenChange(false);
    setQuery("");
    action.run();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!filtered.length) return;
      setActiveIndex((index) => (index + 1) % filtered.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!filtered.length) return;
      setActiveIndex((index) => (index - 1 + filtered.length) % filtered.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const action = filtered[safeActive];
      if (action) runAction(action);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        data-testid="command-palette"
        className="cmd-dialog glass-dialog top-[12%] w-[calc(100%-1.5rem)] max-w-lg translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-lg"
      >
        <DialogTitle className="sr-only">Command palette</DialogTitle>
        <DialogDescription className="sr-only">
          Search and run BriefReady actions, jump to brief sections, or change the theme.
        </DialogDescription>

        <div className="flex items-center gap-2.5 border-b border-line/[0.08] px-4 py-3">
          <Search className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search actions, sections, theme…"
            aria-label="Search commands"
            aria-controls={listId}
            aria-activedescendant={filtered[safeActive] ? `cmd-item-${filtered[safeActive].id}` : undefined}
            role="combobox"
            aria-expanded="true"
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
            data-testid="command-input"
            className="h-8 flex-1 border-0 bg-transparent px-1 text-[15px] text-ink shadow-none hover:border-transparent hover:bg-transparent focus-visible:border-transparent focus-visible:bg-transparent focus-visible:ring-0"
          />
          <kbd className="rounded-md border border-line/10 bg-surface/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-ink-faint">
            Esc
          </kbd>
        </div>

        <div
          id={listId}
          role="listbox"
          aria-label="Commands"
          className="scroll-slim max-h-[min(56dvh,22rem)] overflow-y-auto p-2"
        >
          {grouped.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-ink-muted" data-testid="command-empty">
              No commands match “{query.trim()}”.
            </p>
          ) : (
            grouped.map(({ group, items }) => (
              <div key={group} role="group" aria-label={group} className="mb-1 last:mb-0">
                <p className="cmd-group-label">{group}</p>
                {items.map((action) => {
                  const index = flatIndex.get(action.id) ?? 0;
                  const active = index === safeActive;
                  const Icon = action.icon;
                  return (
                    <button
                      key={action.id}
                      id={`cmd-item-${action.id}`}
                      type="button"
                      role="option"
                      aria-selected={active}
                      data-active={active}
                      data-testid={`command-${action.id}`}
                      tabIndex={-1}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => runAction(action)}
                      className="cmd-item"
                    >
                      <span className="cmd-item-icon">
                        <Icon className="size-3.5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0 flex-1 truncate">{action.label}</span>
                      {action.hint && (
                        <span className="hidden truncate font-mono text-[10px] text-ink-faint sm:inline">
                          {action.hint}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-line/[0.08] px-4 py-2 font-mono text-[10px] text-ink-faint">
          <span className="flex items-center gap-1.5">
            <kbd className="rounded border border-line/10 bg-surface/[0.04] px-1.5 py-0.5">↑</kbd>
            <kbd className="rounded border border-line/10 bg-surface/[0.04] px-1.5 py-0.5">↓</kbd>
            to navigate
            <kbd className="ml-1 rounded border border-line/10 bg-surface/[0.04] px-1.5 py-0.5">↵</kbd>
            to run
          </span>
          <span className="hidden sm:inline">BriefReady commands</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
