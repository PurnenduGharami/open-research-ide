"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  ArrowLeft, ArrowRight, ChevronRight, ChevronsUpDown, Compass, Files, GitBranch, HardDrive,
  History, ListChecks, LockKeyhole, Maximize, Minimize, PanelLeft, PanelsTopLeft, ScanSearch,
  Share, Sparkles, SquarePen,
  Columns2,
  ExternalLink,
  FileText,
  FlaskConical,
  FolderOpen,
  FolderTree,
  Lightbulb,
  LoaderCircle,
  Microscope,
  Moon,
  Network,
  Package,
  PanelRight,
  Plus,
  Search,
  ShieldCheck,
  Square,
  Sun,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import { CommandPalette, WorkspaceSidebar } from "../components";
import type { SidebarTab } from "../components";
import { NODE_LABELS } from "../packages/contracts";
import type {
  ContradictionResolution,
  DiagnosticItem,
  ExperimentModality,
  InvestigationMode,
  ManuscriptDocument,
  MetricObservation,
  ResearchNode,
  ResearchProject,
  ResearchProjectSummary,
  RunTelemetry,
  SetupStatus,
  ViewId,
  WorkspaceFileEntry,
} from "../packages/contracts";
import {
  CONTRADICTION_RESOLUTION_LABELS,
  abstractSnippet,
  resolveContradictionSides,
  splitAbstractAroundQuote,
} from "../src/contradictions";
import { computeProjectDiagnostics } from "../src/diagnostics";
import { FilesWorkspace } from "./FilesWorkspace";
import { LandingHome } from "./LandingHome";
import { LiteratureWorkspace } from "./LiteratureWorkspace";
import { ManuscriptStudio } from "./ManuscriptStudio";
import { CompetingHypothesesPanel, IdeationAndTasksPanel } from "./PlanningPanels";
import { SetupModal } from "./SetupModal";
import { TestingWorkspace } from "./TestingWorkspace";
import { EvidenceMap } from "./EvidenceMap";
import { ResearchAssistant } from "./ResearchAssistant";
import { PaneDivider } from "./PaneDivider";
import { MonoMeta, StatusBadge } from "./ui";

export interface DashboardProps {
  project: ResearchProject | null;
  projects: ResearchProjectSummary[];
  files: WorkspaceFileEntry[];
  showHome: boolean;
  telemetry: RunTelemetry;
  streamingDelta: string;
  activeView: ViewId;
  onViewChange: (view: ViewId) => void;
  onGoHome: () => void;
  onSelectProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
  onStart: (curiosity: string, mode: InvestigationMode) => void;
  onLoadSample: () => void;
  onCreateBlank: () => void;
  onImportBundle: (file: File) => void;
  onRefreshFiles: (projectId?: string) => Promise<void>;
  onProjectSaved: (project: ResearchProject) => Promise<void>;
  onContinue: (message: string) => void;
  onTriggerReviewPanel: () => void;
  onSynthesizeExperiment: (modality?: ExperimentModality) => void;
  onStop: () => void;
  onPreflight: () => Promise<SetupStatus>;
  onSaveConfig: (payload: Record<string, unknown>) => Promise<SetupStatus>;
  onSelectNode: (id: string) => void;
  onJumpToPassage: (paperId: string, quote?: string) => void;
  selectedNodeId?: string;
  highlightedQuote?: string;
  onEvidenceAction: (id: string, action: "confirm" | "unconfirm" | "reject") => void;
  onAddManualEvidence: (paperId: string, quote: string, title?: string, meta?: { sourceField?: "abstract" | "fullText"; page?: number }) => void;
  onAddPaperByDoi: (doi: string) => void;
  onImportReferences: (payload: Record<string, unknown>) => Promise<void>;
  onSearchDirect: (query: string) => Promise<Array<Record<string, unknown>>>;
  onAddSearchedPapers: (papers: Array<Record<string, unknown>>) => Promise<void>;
  onUploadPdf: (file: File, paperId?: string) => Promise<void>;
  onFetchOaPdf: (paperId: string) => Promise<void>;
  onSnowballPaper: (paperId: string, direction: "references" | "citations" | "both") => Promise<void>;
  onPlanningAction: (payload: Record<string, unknown>) => Promise<void>;
  onUpdateNode: (nodeId: string, patch: { title?: string; data?: Record<string, unknown> }) => void;
  onDeleteNode: (nodeId: string) => void;
  onRunCode: (experimentId: string, code: string) => void;
  onDownloadValidation: (experimentId: string, action: "colab" | "survey-schema" | "survey-csv") => void;
  onDiscoverLabs: () => void;
  onUpdateLab: (nodeId: string, patch: Record<string, unknown>) => void;
  onImportResult: (payload: {
    experimentId: string;
    observations: string;
    metricResults: MetricObservation[];
    csvText?: string;
    datasetName?: string;
    sourceModality?: ExperimentModality;
  }) => void;
  onManuscriptAction: (action: "draft" | "audit" | "humanize" | "save" | "ai-refine", manuscript?: ManuscriptDocument, extra?: { sectionId?: string }) => void;
  onExport: () => void;
  busy: boolean;
  error?: string;
  graph?: (inspect: (id: string) => void) => ReactNode;
  exportPanel?: ReactNode;
}

const NAV_ITEMS: Array<{ id: ViewId; label: string; icon: typeof Microscope }> = [
  { id: "research", label: "Research", icon: Microscope },
  { id: "workspace", label: "Files & Notes", icon: FolderOpen },
  { id: "literature", label: "Literature", icon: BookOpen },
  { id: "experiments", label: "Validation", icon: FlaskConical },
  { id: "graph", label: "Knowledge Graph", icon: Network },
  { id: "manuscript", label: "Manuscript", icon: FileText },
  { id: "published", label: "Published", icon: Package },
];

const TRIAGE_OPTIONS: ContradictionResolution[] = [
  "true-disagreement",
  "different-definitions",
  "different-conditions",
  "unresolved",
];

function formatElapsed(elapsedMs?: number): string {
  if (typeof elapsedMs !== "number" || !Number.isFinite(elapsedMs) || elapsedMs < 0) return "—";
  const sec = Math.floor(elapsedMs / 1000);
  const min = Math.floor(sec / 60);
  return `${min}:${String(sec % 60).padStart(2, "0")}`;
}

function countFlatFiles(entries: WorkspaceFileEntry[]): number {
  let total = 0;
  for (const e of entries) {
    if (e.kind === "file") total += 1;
    if (e.children) total += countFlatFiles(e.children);
  }
  return total;
}

export function ResearchDashboard(props: DashboardProps) {
  const {
    project,
    projects,
    files,
    showHome,
    telemetry,
    streamingDelta,
    activeView,
    onViewChange: changeView,
    onGoHome,
    onSelectProject,
    onDeleteProject,
    onStart,
    onLoadSample,
    onCreateBlank,
    onImportBundle,
    onRefreshFiles,
    onProjectSaved,
    onContinue,
    onTriggerReviewPanel,
    onSynthesizeExperiment,
    onStop,
    onPreflight,
    onSaveConfig,
    onSelectNode,
    onJumpToPassage,
    selectedNodeId,
    highlightedQuote,
    onEvidenceAction,
    onAddManualEvidence,
    onAddPaperByDoi,
    onImportReferences,
    onSearchDirect,
    onAddSearchedPapers,
    onUploadPdf,
    onFetchOaPdf,
    onSnowballPaper,
    onPlanningAction,
    onUpdateNode,
    onDeleteNode,
    onRunCode,
    onDownloadValidation,
    onDiscoverLabs,
    onUpdateLab,
    onImportResult,
    onManuscriptAction,
    onExport,
    busy,
    error,
    graph,
    exportPanel,
  } = props;

  const [sidebarVisible, setSidebarVisible] = useState(true);
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>("explorer");
  const [explorerOpen, setExplorerOpen] = useState(true);
  const [mobileSidebar, setMobileSidebar] = useState(false);
  const [panel, setPanel] = useState<"assistant" | "inspector">("assistant");
  const [panelOpen, setPanelOpen] = useState<boolean>();
  const [leftWidth, setLeftWidth] = useState(236);
  const [rightWidth, setRightWidth] = useState(338);
  const [focusMode, setFocusMode] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteMode, setPaletteMode] = useState<"commands" | "search">("commands");
  const [requestedFile, setRequestedFile] = useState<{ path: string }>();
  const [dirtyFiles, setDirtyFiles] = useState(false);
  const canLeave = () => !dirtyFiles || window.confirm("Discard unsaved file edits and leave this project?");
  const [activePath, setActivePath] = useState("");
  const [statsCsvPath, setStatsCsvPath] = useState<string>();
  const [researchSubTab, setResearchSubTab] = useState<"canvas" | "planning" | "matrix">("canvas");
  const [modifier, setModifier] = useState("Ctrl");
  const [history, setHistory] = useState({ views: [activeView], index: 0 });
  const isLanding = showHome || !project;
  const showRight = !focusMode && (panelOpen ?? activeView === "research");
  const showLeft = !focusMode && sidebarVisible;
  const active = telemetry.status === "running" || telemetry.status === "connecting";
  const selectedNode = project?.nodes.find((n) => n.id === selectedNodeId);
  const totalFiles = countFlatFiles(files);
  const diagnostics = computeProjectDiagnostics(project, files);
  const problemCount = diagnostics.filter((d) => d.severity !== "info").length;
  const canvas = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setModifier("⌘");
    try {
      if (localStorage.getItem("ori-theme") === "dark") setTheme("dark");
      const widths = JSON.parse(localStorage.getItem("ori-widths") || "null");
      if (widths?.left >= 205 && widths.left <= 340) setLeftWidth(Number(widths.left));
      if (widths?.right >= 292 && widths.right <= 480) setRightWidth(Number(widths.right));
    } catch { /* Layout storage is optional. */ }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      try { localStorage.setItem("ori-widths", JSON.stringify({ left: leftWidth, right: rightWidth })); } catch {}
    }, 250);
    return () => clearTimeout(timer);
  }, [leftWidth, rightWidth]);

  const toggleTheme = () => {
    const next = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("ori-theme", next); } catch {}
  };

  useEffect(() => {
    setHistory({ views: [activeView], index: 0 });
    setPanelOpen(undefined);
    setPanel("assistant");
    setMobileSidebar(false);
    setFocusMode(false);
    setRequestedFile(undefined);
    setDirtyFiles(false);
    setActivePath("");
    setStatsCsvPath(undefined);
    setResearchSubTab("canvas");
    setPaletteOpen(false);
  }, [project?.projectId, isLanding]);

  useEffect(() => {
    setHistory(prev => {
      if (prev.views[prev.index] === activeView) return prev;
      const views = [...prev.views.slice(0, prev.index + 1), activeView].slice(-50);
      return { views, index: views.length - 1 };
    });
    canvas.current?.scrollTo(0, 0);
  }, [activeView, researchSubTab, project?.projectId]);

  const onViewChange = (view: ViewId) => {
    setMobileSidebar(false);
    setPanelOpen(undefined);
    setPanel("assistant");
    changeView(view);
  };

  const go = (step: number) => {
    const index = history.index + step;
    if (!history.views[index]) return;
    setHistory({ ...history, index });
    onViewChange(history.views[index]);
  };

  const toggleSidebar = () => {
    setFocusMode(false);
    if (matchMedia("(max-width: 820px)").matches) {
      setMobileSidebar(v => !v);
      setPanelOpen(false);
    } else setSidebarVisible(v => !v);
  };
  const openPanel = (next: "assistant" | "inspector") => {
    setFocusMode(false);
    setMobileSidebar(false);
    setPanel(next);
    setPanelOpen(true);
  };
  const inspect = (id: string) => {
    onSelectNode(id);
    openPanel("inspector");
  };
  useEffect(() => {
    if (selectedNodeId) openPanel("inspector");
  }, [selectedNodeId]);

  const toggleRight = () => {
    const compact = matchMedia("(max-width: 1100px)").matches;
    if (showRight && (!compact || panelOpen)) setPanelOpen(false);
    else openPanel(panel);
  };
  const openPalette = (mode: "commands" | "search") => {
    setPaletteMode(mode);
    setPaletteOpen(true);
  };

  useEffect(() => {
    if (isLanding) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      if (event.key === "Escape") {
        if (focusMode) setFocusMode(false);
        else if (mobileSidebar) setMobileSidebar(false);
        else if (panelOpen && matchMedia("(max-width: 1100px)").matches) setPanelOpen(false);
        return;
      }
      if (!(event.ctrlKey || event.metaKey)) return;
      const key = event.key.toLowerCase();
      if (event.shiftKey && key === "f") openPalette("search");
      else if (key === "k" || (event.shiftKey && key === "p")) openPalette("commands");
      else if (key === "b") toggleSidebar();
      else if (key === "l" && event.shiftKey) {
        openPanel("assistant");
        requestAnimationFrame(() => document.getElementById("ori-followup-input")?.focus());
      } else if (event.code === "Period" && event.shiftKey) setFocusMode(v => !v);
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isLanding, focusMode, mobileSidebar, panelOpen]);

  const counts: Record<ViewId, number> = {
    research: project?.uiBlocks.length ?? 0,
    workspace: totalFiles,
    literature: project?.nodes.filter((n) => n.type === "paper").length ?? 0,
    experiments: project?.nodes.filter((n) => n.type === "experiment").length ?? 0,
    graph: project?.nodes.length ?? 0,
    manuscript: project?.manuscript ? project.manuscript.sections.length : 0,
    published: project?.exports.length ?? 0,
  };

  const handleOpenFile = (filePath: string) => {
    setRequestedFile({ path: filePath });
    onViewChange("workspace");
  };

  const handleCreateNote = async (notePath: string) => {
    if (!project) return;
    const exists = (entries: WorkspaceFileEntry[]): boolean => entries.some(entry =>
      entry.path === notePath || Boolean(entry.children && exists(entry.children)));
    if (exists(files)) {
      handleOpenFile(notePath);
      return;
    }
    await fetch("/api/files", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: project.projectId, action: "write", path: notePath, content: `# ${notePath}\n\n` }),
    });
    await onRefreshFiles(project.projectId);
    handleOpenFile(notePath);
  };

  const handleCreateFolder = async (folderPath: string) => {
    if (!project) return;
    await fetch("/api/files", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: project.projectId, action: "mkdir", path: folderPath }),
    });
    await onRefreshFiles(project.projectId);
  };

  const handleDeleteFile = async (relPath: string) => {
    if (!project) return;
    await fetch("/api/files", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: project.projectId, path: relPath }),
    });
    await onRefreshFiles(project.projectId);
  };

  const handleSelectDiagnostic = (item: DiagnosticItem) => {
    onViewChange(item.targetView);
    if (item.nodeId) {
      inspect(item.nodeId);
    }
    if (item.filePath) {
      handleOpenFile(item.filePath);
    }
  };

  const hasTps = typeof telemetry.outputTokens === "number" && telemetry.outputTokens > 0 && typeof telemetry.outputTps === "number";

  const toggleRailTool = (tool: SidebarTab) => {
    setFocusMode(false);
    setSidebarVisible(true);
    if (matchMedia("(max-width: 820px)").matches) {
      setMobileSidebar(true);
      setPanelOpen(false);
    }
    setSidebarTab(tool);
    setExplorerOpen(true);
  };

  const nav = (
    <nav className="view-nav" aria-label="Research views">
      {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
        <button key={id} className="nav-item" onClick={() => onViewChange(id)}
          aria-label={`${label} (${counts[id]})`} aria-current={activeView === id ? "page" : undefined}
          title={`${label} (${counts[id]})`}>
          <Icon size={17} strokeWidth={1.8} />
          <span>{label}</span>
          {counts[id] > 0 && <small>{counts[id]}</small>}
        </button>
      ))}
    </nav>
  );
  const switcher = projects.length > 0 && (
    <label className="project-picker">
      <FolderOpen size={16} />
      <span>{isLanding ? "Saved projects" : project.title.replace(/ \(Sample Walkthrough\)$/, "")}</span>
      <ChevronsUpDown size={14} />
      <select aria-label="Switch research project" value={isLanding ? "" : project.projectId}
        onChange={e => { if (e.target.value && canLeave()) onSelectProject(e.target.value); }}>
        <option value="" disabled>Projects ({projects.length})</option>
        {projects.map(p => <option key={p.projectId} value={p.projectId}>{p.title} · r{p.revision}</option>)}
      </select>
    </label>
  );

  return (
    <div className={["ori-app", isLanding ? "home" : "workbench", !showLeft && "compact-left",
      !showRight && "compact-right", mobileSidebar && "left-open", panelOpen && showRight && "right-open",
      focusMode && "focus-mode"].filter(Boolean).join(" ")}
      style={{ "--sidebar-width": leftWidth + "px", "--panel-width": rightWidth + "px" } as CSSProperties}>
      <a className="ori-skip-link" href="#ori-main-content">Skip to main content</a>
      <header className="ori-topbar">
        <div className="brand-zone">
          <button type="button" className="ori-brand-btn" onClick={() => { if (canLeave()) onGoHome(); }} title="Open Research home">
            <img width={28} height={28} src="/icon.svg" alt="" />
            <span>Open Research</span>
          </button>
          {!isLanding && (
            <button className="ori-rail-mini-btn" title={`Toggle sidebar (${modifier}+B)`} aria-label="Toggle sidebar" onClick={toggleSidebar}>
              <PanelLeft size={17} />
            </button>
          )}
        </div>
        {!isLanding && (
          <div className="history-nav">
            <button className="ori-rail-mini-btn" aria-label="Back" title="Previous view" disabled={history.index === 0} onClick={() => go(-1)}><ArrowLeft size={16} /></button>
            <button className="ori-rail-mini-btn" aria-label="Forward" title="Next view" disabled={history.index >= history.views.length - 1} onClick={() => go(1)}><ArrowRight size={16} /></button>
          </div>
        )}
        <div className="title-center">
          {isLanding ? switcher : (
            <button type="button" className="ori-cmd-trigger" onClick={() => openPalette("commands")} aria-label="Open command palette (Ctrl+K)">
              <Search size={15} />
              <span>Search files, papers, commands…</span>
              <kbd>{modifier} K</kbd>
            </button>
          )}
        </div>
        <div className="ori-topbar-right">
          {!isLanding && active && (
            <div className="ori-live-pill">
              <LoaderCircle size={12} className="ori-spin" />
              <span>{formatElapsed(telemetry.elapsedMs)}</span>
              {hasTps && <span>· {telemetry.outputTps!.toFixed(1)} tps</span>}
              <button type="button" className="ori-pill-stop" onClick={onStop} disabled={busy} aria-label="Stop active run">
                <Square size={10} />
              </button>
            </div>
          )}
          {!isLanding && <button className="ori-rail-mini-btn new-project" onClick={() => { if (canLeave()) onGoHome(); }} aria-label="New research" title="New research"><SquarePen size={17} /></button>}
          <button className="ori-rail-mini-btn" onClick={toggleTheme} aria-label="Toggle color theme"
            title={theme === "light" ? "Use dark theme" : "Use light theme"}>
            {theme === "light" ? <Moon size={17} /> : <Sun size={17} />}
          </button>
          <SetupModal onPreflight={onPreflight} onSaveConfig={onSaveConfig} />
          {!isLanding && (
            <>
              <span className="tool-divider" />
              <button className="ori-rail-mini-btn panel-toggle" onClick={toggleRight} aria-label="Toggle assistant and inspector" title="Assistant and inspector">
                <PanelRight size={17} />
              </button>
              <button className="ori-btn ori-btn--primary ori-btn--sm export-action" onClick={onExport} disabled={busy} aria-label="Export">
                <Share size={15} /><span>Export</span>
              </button>
            </>
          )}
        </div>
      </header>

      {isLanding ? (
        <LandingHome projects={projects} busy={busy} error={error} onStart={onStart}
          onLoadSample={onLoadSample} onCreateBlank={onCreateBlank} onImportBundle={onImportBundle}
          onSelectProject={onSelectProject} onDeleteProject={onDeleteProject} />
      ) : (
        <>
          <div className="ori-workspace">
            <button className="drawer-scrim" aria-label="Dismiss panel" onClick={() => { setMobileSidebar(false); setPanelOpen(false); }} />
            <div className="left-pane">
              <div className="nav-scroll">
                {switcher}
                <div className="nav-heading">
                  <span>Workspace</span>
                  <button className="ori-rail-mini-btn" title="New workspace" aria-label="Start an investigation" onClick={() => { if (canLeave()) onGoHome(); }}><Plus size={15} /></button>
                </div>
                {nav}
                <WorkspaceSidebar key={project.projectId} project={project} files={files}
                  activeFilePath={activePath} tab={sidebarTab}
                  expandedPanel={explorerOpen}
                  onClose={() => {
                    if (sidebarTab !== "explorer") setSidebarTab("explorer");
                    else setExplorerOpen(v => !v);
                  }}
                  onOpenFile={handleOpenFile}
                  onCreateNote={(p) => void handleCreateNote(p)}
                  onCreateFolder={(p) => void handleCreateFolder(p)}
                  onDeleteFile={(p) => { if (window.confirm(`Delete ${p} from the workspace?`)) void handleDeleteFile(p); }}
                  onSelectDiagnostic={handleSelectDiagnostic}
                  onSelectNode={(nodeId, view) => { if (view) onViewChange(view); inspect(nodeId); }}
                />
              </div>
              <div className="nav-tools">
                {([["explorer", FolderTree, "Explorer"], ["search", Search, "Workspace Search"],
                  ["problems", AlertTriangle, "Integrity problems"], ["history", History, "Revision History"]] as const).map(([id, Icon, label]) => (
                  <button key={id} className="ori-rail-mini-btn" aria-pressed={sidebarTab === id && explorerOpen}
                    onClick={() => toggleRailTool(id)} aria-label={label} title={label}><Icon size={17} /></button>
                ))}
              </div>
              <PaneDivider side="left" width={leftWidth} onResize={setLeftWidth} />
            </div>

            <main id="ori-main-content" className="ori-canvas" tabIndex={-1}>
              <div className="mobile-nav">{nav}</div>
              <div className="canvas-bar">
                {activeView === "research" ? (
                  <div className="doc-tabs" role="tablist" aria-label="Research view panels">
                    {([["canvas", PanelsTopLeft, "Canvas", null],
                      ["planning", ListChecks, "Ideation & Tasks", (project.ideas?.length ?? 0) + (project.tasks?.length ?? 0)],
                      ["matrix", Lightbulb, "Hypotheses", project.nodes.filter(n => n.type === "hypothesis").length]] as const)
                      .map(([id, Icon, label, count]) => (
                        <button key={id} role="tab" aria-selected={researchSubTab === id} onClick={() => setResearchSubTab(id)}>
                          <Icon size={15} />{label}{count !== null && <small>{count}</small>}
                        </button>
                      ))}
                  </div>
                ) : (
                  <div className="breadcrumb"><span>{project.title}</span><ChevronRight size={13} />{NAV_ITEMS.find(v => v.id === activeView)?.label}</div>
                )}
                <button className="ori-rail-mini-btn focus-btn" title="Focus mode (Ctrl/⌘+Shift+.)" aria-label="Toggle focus mode"
                  aria-pressed={focusMode} onClick={() => setFocusMode(v => !v)}>
                  {focusMode ? <Minimize size={15} /> : <Maximize size={15} />}
                </button>
              </div>
              <div className="ori-canvas-scroll" ref={canvas}>
                <div key={project.projectId} className={`ori-canvas-body${["graph", "workspace", "manuscript"].includes(activeView) ? " ori-canvas-body--wide" : ""}`}>
                  {error ? (
                    <div className="ori-banner ori-banner--danger" role="alert">
                      <AlertCircle size={17} aria-hidden="true" />
                      <div><strong>Action error:</strong> {error}</div>
                    </div>
                  ) : null}

                  {(active || streamingDelta) && (!showRight || panel !== "assistant" || panelOpen === undefined) ? (
                    <section className={`ori-live-stream${showRight && panel === "assistant" ? " stream-compact" : ""}`} aria-live="polite">
                      <div className="ori-live-stage">
                        {active ? <LoaderCircle size={15} className="ori-spin" /> : <CheckCircle2 size={15} />}
                        <span>{telemetry.stage || (active ? "Investigating peer-reviewed literature…" : "Latest stream output")}</span>
                      </div>
                      {streamingDelta ? <div className="ori-live-delta">{streamingDelta}</div> : null}
                    </section>
                  ) : null}

                  {activeView === "research" ? (
                    <>
                      <header className="ori-doc-header">
                        <h1 className="ori-doc-title" title={project.title}>{project.title.replace(/ \(Sample Walkthrough\)$/, "")}</h1>
                        <div className="ori-doc-meta">
                          <span className={`project-state is-${project.status}`}><span className="status-light" />{project.status}</span>
                          <span><Compass size={14} />{project.mode === "autonomous" ? "Autonomous" : "Guided"} research</span>
                          {project.title.endsWith("(Sample Walkthrough)") && <span className="sample-tag">Sample walkthrough</span>}
                        </div>
                      </header>

                      {researchSubTab === "canvas" ? (
                        <ResearchCanvasView
                          project={project}
                          busy={busy}
                          onSelectNode={inspect}
                          onJumpToPassage={(paperId, quote) => { onJumpToPassage(paperId, quote); openPanel("inspector"); }}
                          onEvidenceAction={onEvidenceAction}
                          onUpdateNode={onUpdateNode}
                          onTriggerReviewPanel={onTriggerReviewPanel}
                          onViewChange={onViewChange}
                          onMatrix={() => setResearchSubTab("matrix")}
                        />
                      ) : researchSubTab === "planning" ? (
                        <IdeationAndTasksPanel project={project} busy={busy} onPlanningAction={onPlanningAction} />
                      ) : (
                        <CompetingHypothesesPanel
                          project={project}
                          busy={busy}
                          onPlanningAction={onPlanningAction}
                          onSelectNode={inspect}
                        />
                      )}
                    </>
                  ) : null}

                  <div hidden={activeView !== "workspace"}>
                    <FilesWorkspace
                      project={project}
                      files={files}
                      visible={activeView === "workspace"}
                      requestedFile={requestedFile}
                      onActivePath={setActivePath}
                      onDirtyChange={setDirtyFiles}
                      busy={busy}
                      onRefreshFiles={async () => { await onRefreshFiles(project.projectId); }}
                      onSelectNode={inspect}
                      onOpenInStats={(csvPath) => {
                        setStatsCsvPath(csvPath);
                        onViewChange("experiments");
                      }}
                    />
                  </div>

                  {activeView === "literature" ? (
                    <>
                      <SourceBanner project={project} />
                      <LiteratureWorkspace
                        project={project}
                        busy={busy}
                        onSelectNode={inspect}
                        onAddPaperByDoi={onAddPaperByDoi}
                        onUpdateNode={onUpdateNode}
                        onAddManualEvidence={onAddManualEvidence}
                        onImportReferences={onImportReferences}
                        onSearchDirect={onSearchDirect}
                        onAddSearchedPapers={onAddSearchedPapers}
                        onUploadPdf={onUploadPdf}
                        onFetchOaPdf={onFetchOaPdf}
                        onSnowballPaper={onSnowballPaper}
                      />
                    </>
                  ) : null}

                  {activeView === "experiments" ? (
                    <TestingWorkspace
                      project={project}
                      files={files}
                      initialCsvPath={statsCsvPath}
                      busy={busy}
                      onSelectNode={inspect}
                      onSynthesizeExperiment={(modality) => onSynthesizeExperiment(modality)}
                      onRunCode={onRunCode}
                      onDownloadValidation={onDownloadValidation}
                      onDiscoverLabs={onDiscoverLabs}
                      onUpdateLab={onUpdateLab}
                      onImportResult={onImportResult}
                      onProjectSaved={onProjectSaved}
                    />
                  ) : null}

                  {activeView === "graph" ? graph?.(inspect) : null}

                  {activeView === "manuscript" ? (
                    <ManuscriptStudio
                      project={project}
                      busy={busy}
                      onAction={onManuscriptAction}
                      onSelectNode={inspect}
                    />
                  ) : null}

                  {activeView === "published" ? exportPanel : null}
                </div>
              </div>

            </main>
            <aside className="right-pane" aria-label="Assistant and inspector">
              <PaneDivider side="right" width={rightWidth} onResize={setRightWidth} />
              <div className="panel-bar">
                <div className="doc-tabs" role="tablist" aria-label="Tools">
                  <button role="tab" aria-selected={panel === "assistant"} onClick={() => openPanel("assistant")}><Sparkles size={15} />Assistant</button>
                  <button role="tab" aria-selected={panel === "inspector"} onClick={() => openPanel("inspector")}><ScanSearch size={15} />Inspector</button>
                </div>
                <button className="ori-rail-mini-btn" aria-label="Hide right panel" onClick={() => setPanelOpen(false)}><X size={15} /></button>
              </div>
              <ResearchAssistant project={project} key={project.projectId} visible={panel === "assistant" && showRight}
                busy={busy} active={active} onViewChange={onViewChange} onTriggerReviewPanel={onTriggerReviewPanel}
                onSynthesizeExperiment={onSynthesizeExperiment} onContinue={onContinue} telemetry={telemetry}
                streamingDelta={streamingDelta} onStop={onStop} />
              {panel === "inspector" && showRight && (
                <aside className="ori-inspector-rail" aria-label="Research node inspector" key={selectedNodeId}>
                  <NodeInspectorPanel project={project} node={selectedNode} highlightedQuote={highlightedQuote} busy={busy}
                    onClose={() => setPanelOpen(false)} onSelectNode={onSelectNode} onJumpToPassage={onJumpToPassage}
                    onEvidenceAction={onEvidenceAction} onAddManualEvidence={onAddManualEvidence}
                    onUpdateNode={onUpdateNode} onDeleteNode={id => { if (window.confirm("Delete this research item?")) onDeleteNode(id); }}
                  />
                </aside>
              )}
            </aside>
          </div>

          <CommandPalette
            open={paletteOpen} initialMode={paletteMode} project={project} files={files}
            onClose={() => setPaletteOpen(false)} onSwitchView={onViewChange} onOpenFile={handleOpenFile}
            onSelectNode={(id, view) => { if (view) onViewChange(view); inspect(id); }}
            onCreateNewNote={() => void handleCreateNote(`notes/note-${Date.now()}.md`)}
            onExport={onExport} onToggleSidebar={toggleSidebar} onTriggerReview={onTriggerReviewPanel}
            onFocus={() => setFocusMode(v => !v)} onToggleTheme={toggleTheme}
            onAssistant={() => openPanel("assistant")} onInspector={() => openPanel("inspector")}
          />
          <footer className="ori-statusbar">
            <div>
              <span><span className={`status-light is-${project.status}`} />{project.status}</span>
              <button onClick={() => toggleRailTool("history")}><GitBranch size={13} />Revision {project.revision}</button>
              <button onClick={() => toggleRailTool("problems")}><AlertTriangle size={13} />{problemCount} {problemCount === 1 ? "problem" : "problems"}</button>
              <span className="status-files"><Files size={13} />{totalFiles} files</span>
            </div>
            <div>
              <button className="status-security" onClick={() => openPanel("inspector")} title="View evidence in the inspector"><ShieldCheck size={13} />SHA-256 anchoring</button>
              <span className="status-local"><HardDrive size={13} />Local workspace</span>
              <button className="status-assistant" onClick={() => openPanel("assistant")}><Sparkles size={14} />Assistant</button>
            </div>
          </footer>
        </>
      )}
    </div>
  );
}

function SourceBanner({ project }: { project: ResearchProject }) {
  const failures = project.sources.filter((s) => s.status !== "ok" || s.error);
  if (!failures.length) return null;
  return (
    <div className="ori-banner ori-banner--warn">
      <AlertCircle size={16} aria-hidden="true" />
      <div>
        <strong>Source transparency:</strong>{" "}
        {failures.map((s) => `${s.provider} (${s.error || s.status})`).join(" · ")}. No substitute citations were fabricated.
      </div>
    </div>
  );
}

function PaperList({ papers, onSelectNode }: { papers: ResearchNode[]; onSelectNode: (id: string) => void }) {
  if (!papers.length) return <p>No papers retrieved yet.</p>;
  return (
    <ul className="paper-list">
      {papers.map(({ id, title, data }) => (
        <li key={id}>
          <button className="paper-button" onClick={() => onSelectNode(id)}>
            <span className="paper-icon"><FileText size={19} /></span>
            <span className="paper-copy">
              <strong>{title}</strong>
              <span>{[data.authors?.slice(0, 3).join(", "), data.venue?.replace(/ \(Illustrative Sample\)$/, ""), data.year].filter(Boolean).join(" · ")}</span>
            </span>
            <span className="snapshot" title={data.abstract ? "Immutable abstract snapshot" : "Abstract unavailable"}>
              {data.abstract ? <LockKeyhole size={13} /> : <AlertCircle size={13} />}
              <span>{data.abstract ? "Immutable" : "Unavailable"}</span>
            </span>
            <ChevronRight size={15} />
          </button>
          {data.doi && <a href={`https://doi.org/${data.doi}`} target="_blank" rel="noreferrer">{data.doi} <ExternalLink size={11} /></a>}
        </li>
      ))}
    </ul>
  );
}

function HighlightedSnippet({ abstract, quote }: { abstract?: string; quote?: string }) {
  const snippet = abstractSnippet(abstract, quote, 120);
  if (snippet) {
    return (
      <p className="ori-contradiction-quote">
        {snippet.truncatedStart ? "…" : ""}
        {snippet.before}
        <mark className="ori-abstract-mark">{snippet.match}</mark>
        {snippet.after}
        {snippet.truncatedEnd ? "…" : ""}
      </p>
    );
  }
  if (quote) {
    return <p className="ori-contradiction-quote">&ldquo;{quote}&rdquo;</p>;
  }
  if (abstract) {
    return <p className="ori-contradiction-quote">{abstract.slice(0, 220)}{abstract.length > 220 ? "…" : ""}</p>;
  }
  return null;
}

function ResearchCanvasView({
  project,
  busy,
  onSelectNode,
  onJumpToPassage,
  onEvidenceAction,
  onUpdateNode,
  onTriggerReviewPanel,
  onViewChange,
  onMatrix,
}: {
  project: ResearchProject;
  busy: boolean;
  onSelectNode: (id: string) => void;
  onJumpToPassage: (paperId: string, quote?: string) => void;
  onEvidenceAction: (id: string, action: "confirm" | "unconfirm" | "reject") => void;
  onUpdateNode: (nodeId: string, patch: { title?: string; data?: Record<string, unknown> }) => void;
  onTriggerReviewPanel: () => void;
  onViewChange: (view: ViewId) => void;
  onMatrix: () => void;
}) {
  const papers = project.nodes.filter((n) => n.type === "paper");
  const evidence = project.nodes.filter((n) => n.type === "evidence");
  const hypotheses = project.nodes.filter((n) => n.type === "hypothesis");
  const reviews = project.nodes.filter((n) => n.type === "review");
  const experiments = project.nodes.filter((n) => n.type === "experiment");
  const results = project.nodes.filter((n) => n.type === "result");
  const paperMap = new Map(papers.map((p) => [p.id, p]));
  const nodeMap = new Map(project.nodes.map((n) => [n.id, n]));

  const steps = [
    { label: "Literature", complete: papers.length > 0, detail: `${papers.length} papers`, open: () => onViewChange("literature") },
    { label: "Hypotheses", complete: hypotheses.length > 0, detail: `${hypotheses.length} committed`, open: onMatrix },
    { label: "Review", complete: reviews.length >= 3, detail: `${reviews.length} reviews`, open: () => {
      const section = document.querySelector(".block-review");
      if (section) section.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      else if (reviews[0]) onSelectNode(reviews[0].id);
      else onMatrix();
    } },
    { label: "Validation", complete: experiments.length > 0, detail: results.length ? `${results.length} results` : `${experiments.length} plans`, open: () => onViewChange("experiments") },
    { label: "Manuscript", complete: Boolean(project.manuscript), detail: project.exports.length ? "Exported" : project.manuscript ? "Draft ready" : "No draft", open: () => onViewChange("manuscript") },
  ];
  const blockIcons = { literature: BookOpen, analysis: Lightbulb, review: ShieldCheck, experiment: FlaskConical, result: ClipboardCheck };

  return (
    <>
      <section className="stages" aria-label="Investigation stages">
        {steps.map((step, i) => (
          <button key={step.label} title={step.label + " · " + step.detail} onClick={step.open}
            aria-label={`Stage ${i + 1}, ${step.label.toLowerCase()}, ${step.detail}`} className={step.complete ? "complete" : ""}>
            <span>{step.complete ? <Check size={11} strokeWidth={3} /> : i + 1}</span>
            {step.label}
          </button>
        ))}
      </section>
      <SourceBanner project={project} />
      <EvidenceMap project={project} onSelectNode={onSelectNode} onExpand={() => onViewChange("graph")} onFindPapers={() => onViewChange("literature")} />

      {project.uiBlocks.map((block) => {
        const nodes = block.nodeIds.map((id) => nodeMap.get(id)).filter((n): n is ResearchNode => Boolean(n));
        if (!nodes.length) return null;
        const Icon = blockIcons[block.kind];
        return (
          <section key={block.id} className={`ori-section-block project-block block-${block.kind}`}>
            <div className="block-heading">
              <Icon size={17} />
              <h2 title={block.title}>{block.title.replace(/ \(Illustrative Sample\)$/, "")}</h2>
              <small>{nodes.length}</small>
              {block.kind === "literature" && <button onClick={() => onViewChange("literature")}>Open library <ArrowUpRight size={14} /></button>}
            </div>

            {block.kind === "literature" ? (
              <PaperList papers={nodes.filter((n) => n.type === "paper")} onSelectNode={onSelectNode} />
            ) : null}

            {block.kind === "analysis" ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                {nodes.filter((n) => n.type === "evidence" || n.type === "contradiction").length > 0 ? (
                  <div className="ori-evidence-list">
                    {nodes.filter((n) => n.type === "evidence" || n.type === "contradiction").map((node) => {
                      if (node.type === "contradiction") {
                        const sides = resolveContradictionSides(project, node);
                        const resolution = (node.data.resolution as ContradictionResolution) || "unresolved";
                        const resMeta = CONTRADICTION_RESOLUTION_LABELS[resolution] ?? CONTRADICTION_RESOLUTION_LABELS.unresolved;
                        return (
                          <div key={node.id} className="ori-evidence-entry ori-evidence-entry--contradiction">
                            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                              <button type="button" className="ori-text-link" style={{ fontWeight: 600 }} onClick={() => onSelectNode(node.id)}>
                                {node.title}
                              </button>
                              <StatusBadge tone={resMeta.tone}>{resMeta.label}</StatusBadge>
                            </div>
                            {typeof node.data.description === "string" ? (
                              <p style={{ fontSize: 13.5, color: "var(--text-secondary)" }}>{node.data.description}</p>
                            ) : null}
                            {sides.length > 0 ? (
                              <div className="ori-contradiction-grid">
                                {sides.map((side) => (
                                  <div key={side.key} className="ori-contradiction-side">
                                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                                      <MonoMeta>{side.sideLabel}</MonoMeta>
                                      {side.paper?.data.year ? <MonoMeta>{side.paper.data.year}</MonoMeta> : null}
                                    </div>
                                    {side.paper ? (
                                      <strong style={{ fontSize: 13, color: "var(--text-primary)" }}>{side.paper.title}</strong>
                                    ) : null}
                                    <HighlightedSnippet abstract={side.abstract} quote={side.quote} />
                                    {side.definitionNote ? (
                                      <p style={{ fontSize: 12, color: "var(--text-secondary)" }}>{side.definitionNote}</p>
                                    ) : null}
                                    {side.paper ? (
                                      <button
                                        type="button"
                                        className="ori-text-link"
                                        style={{ fontSize: 12, alignSelf: "flex-start" }}
                                        onClick={() => onJumpToPassage(side.paper!.id, side.quote)}
                                      >
                                        Jump to passage in paper <ArrowUpRight size={12} />
                                      </button>
                                    ) : null}
                                  </div>
                                ))}
                              </div>
                            ) : null}
                            <div className="ori-triage-row" role="group" aria-label="Classify contradiction">
                              <MonoMeta>Triage:</MonoMeta>
                              {TRIAGE_OPTIONS.map((option) => (
                                <button
                                  key={option}
                                  type="button"
                                  disabled={busy}
                                  className={`ori-chip-btn${resolution === option ? " ori-chip-btn--active" : ""}`}
                                  onClick={() => onUpdateNode(node.id, { data: { resolution: option } })}
                                >
                                  {CONTRADICTION_RESOLUTION_LABELS[option].shortLabel}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      }

                      const sourcePaper = node.data.paperId ? paperMap.get(node.data.paperId) : undefined;
                      const rejected = node.data.verificationStatus === "rejected";
                      const entryCls = node.data.verified ? "ori-evidence-entry ori-evidence-entry--verified" : "ori-evidence-entry";
                      return (
                        <div key={node.id} className={entryCls}>
                          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                            <button type="button" className="ori-text-link" style={{ fontWeight: 600 }} onClick={() => onSelectNode(node.id)}>
                              {node.title}
                            </button>
                            <StatusBadge tone={rejected ? "danger" : node.data.verified ? "ok" : "warn"}>
                              {rejected ? "Rejected" : node.data.verified ? "Confirmed" : "Unverified"}
                            </StatusBadge>
                          </div>
                          {node.data.quote ? <blockquote>&ldquo;{node.data.quote}&rdquo;</blockquote> : null}
                          <div className="ori-evidence-actions">
                            {sourcePaper ? (
                              <button
                                type="button"
                                className="ori-text-link"
                                style={{ fontSize: 12 }}
                                onClick={() => onJumpToPassage(sourcePaper.id, node.data.quote)}
                              >
                                Jump to passage: {sourcePaper.title} <ArrowUpRight size={12} />
                              </button>
                            ) : null}
                            {!node.data.verified ? (
                              <button type="button" className="ori-btn ori-btn--primary ori-btn--sm" disabled={busy} onClick={() => onEvidenceAction(node.id, "confirm")}>
                                <ClipboardCheck size={13} /> Confirm evidence
                              </button>
                            ) : null}
                            {node.data.verified ? (
                              <button type="button" className="ori-btn ori-btn--secondary ori-btn--sm" disabled={busy} onClick={() => onEvidenceAction(node.id, "unconfirm")}>
                                Unconfirm
                              </button>
                            ) : null}
                            {!rejected ? (
                              <button type="button" className="ori-btn ori-btn--ghost ori-btn--sm" disabled={busy} onClick={() => onEvidenceAction(node.id, "reject")}>
                                <XCircle size={13} /> Reject
                              </button>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : null}

                {nodes.filter((n) => n.type === "gap").map((gap) => (
                  <div key={gap.id} className="ori-evidence-entry ori-evidence-entry--gap">
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <StatusBadge tone="warn">Research gap</StatusBadge>
                      <button type="button" className="ori-text-link" style={{ fontWeight: 600 }} onClick={() => onSelectNode(gap.id)}>{gap.title}</button>
                    </div>
                    {typeof gap.data.description === "string" ? <p style={{ fontSize: 14, color: "var(--text-secondary)" }}>{gap.data.description}</p> : null}
                  </div>
                ))}

                {nodes.filter((n) => n.type === "hypothesis").map((hyp) => (
                  <div key={hyp.id} className="ori-hypothesis-strip">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                      <StatusBadge tone="accent"><Lightbulb size={12} /> Hypothesis</StatusBadge>
                      <button type="button" className="ori-btn ori-btn--secondary ori-btn--sm" disabled={busy} onClick={onTriggerReviewPanel}>
                        <ShieldCheck size={13} /> Audit with Independent Review Panel
                      </button>
                    </div>
                    <button type="button" className="ori-text-link" style={{ fontWeight: 600, fontSize: 16 }} onClick={() => onSelectNode(hyp.id)}>{hyp.title}</button>
                    {typeof hyp.data.statement === "string" ? <p style={{ fontSize: 14, color: "var(--text-secondary)" }}>{hyp.data.statement}</p> : null}
                  </div>
                ))}
              </div>
            ) : null}

            {block.kind === "review" ? (
              <div className="ori-review-grid">
                {(["auditor", "critic", "feasibility"] as const).map((role) => {
                  const review = nodes.find((n) => n.data.reviewer?.toLowerCase() === role);
                  const roleTitle = role === "auditor" ? "Evidence Auditor" : role === "critic" ? "Methodology Critic" : "Feasibility Reviewer";
                  return (
                    <article key={role} className="ori-review-card">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <strong style={{ fontSize: 14 }}>{roleTitle}</strong>
                        <StatusBadge tone="neutral">Zero-memory</StatusBadge>
                      </div>
                      {review ? (
                        <>
                          <button type="button" className="ori-text-link" style={{ fontSize: 12 }} onClick={() => onSelectNode(review.id)}>Inspect provenance</button>
                          {review.data.verdict ? <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>{review.data.verdict}</p> : null}
                          {review.data.parseError ? <p style={{ fontSize: 12, color: "var(--status-danger)" }}>{review.data.parseError}</p> : null}
                          {(review.data.findings || []).map((f, idx) => (
                            <div key={idx} className="ori-finding-item">
                              <StatusBadge tone={f.severity === "high" ? "danger" : f.severity === "medium" ? "warn" : "neutral"}>
                                {f.severity || "medium"}
                              </StatusBadge>
                              <strong>{f.claim || f.finding}</strong>
                              <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>{f.rationale}</span>
                            </div>
                          ))}
                        </>
                      ) : <p style={{ fontSize: 13, color: "var(--text-muted)" }}>Not run yet.</p>}
                    </article>
                  );
                })}
              </div>
            ) : null}

            {block.kind === "experiment" ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {nodes.filter((n) => n.type === "experiment").map((exp) => (
                  <div key={exp.id} className="ori-panel">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                      <button type="button" className="ori-text-link" style={{ fontWeight: 600, fontSize: 16 }} onClick={() => onSelectNode(exp.id)}>{exp.title}</button>
                      <button type="button" className="ori-btn ori-btn--primary ori-btn--sm" onClick={() => onViewChange("experiments")}>
                        Open Validation Workspace
                      </button>
                    </div>
                    <p style={{ fontSize: 14, color: "var(--text-secondary)" }}>
                      Modality: <strong>{exp.data.modality || "general"}</strong> · {(exp.data.protocol || []).length} steps · {(exp.data.expectedOutcomes || []).length} frozen expectations
                    </p>
                  </div>
                ))}
              </div>
            ) : null}

            {block.kind === "result" ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {nodes.filter((n) => n.type === "result").map((res) => (
                  <div key={res.id} className="ori-panel">
                    <button type="button" className="ori-text-link" style={{ fontWeight: 600 }} onClick={() => onSelectNode(res.id)}>{res.title}</button>
                    <p style={{ fontSize: 14, color: "var(--text-secondary)" }}>{res.data.observations}</p>
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        );
      })}

      {evidence.length > 0 && project.uiBlocks.every((b) => b.kind !== "analysis") ? (
        <section className="ori-section-block">
          <h2>Anchored Evidence ({evidence.length})</h2>
          <div className="ori-evidence-list">
            {evidence.map((ev) => (
              <div key={ev.id} className="ori-evidence-entry">
                <button type="button" className="ori-text-link" onClick={() => onSelectNode(ev.id)}>{ev.title}</button>
                {ev.data.quote ? <blockquote>{ev.data.quote}</blockquote> : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}

function NodeInspectorPanel({
  project,
  node,
  highlightedQuote,
  busy,
  onClose,
  onSelectNode,
  onJumpToPassage,
  onEvidenceAction,
  onAddManualEvidence,
  onUpdateNode,
  onDeleteNode,
}: {
  project: ResearchProject;
  node?: ResearchNode;
  highlightedQuote?: string;
  busy: boolean;
  onClose: () => void;
  onSelectNode: (id: string) => void;
  onJumpToPassage: (paperId: string, quote?: string) => void;
  onEvidenceAction: (id: string, action: "confirm" | "unconfirm" | "reject") => void;
  onAddManualEvidence: (paperId: string, quote: string, title?: string) => void;
  onUpdateNode: (nodeId: string, patch: { title?: string; data?: Record<string, unknown> }) => void;
  onDeleteNode: (nodeId: string) => void;
}) {
  const [quoteText, setQuoteText] = useState("");
  const [quoteTitle, setQuoteTitle] = useState("");
  const [editingTitle, setEditingTitle] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const markRef = useRef<HTMLElement>(null);
  const compareDialogRef = useRef<HTMLDialogElement>(null);

  const paperAbstract = node?.type === "paper" && typeof node.data.abstract === "string" ? node.data.abstract : undefined;
  const fallbackPaperQuote = node?.type === "paper"
    ? project.nodes.find((n) => n.type === "evidence" && n.data.paperId === node.id && typeof n.data.quote === "string")?.data.quote
    : undefined;
  const activePaperQuote = highlightedQuote && splitAbstractAroundQuote(paperAbstract, highlightedQuote)
    ? highlightedQuote
    : fallbackPaperQuote;
  const highlightedAbstractSplit = splitAbstractAroundQuote(paperAbstract, activePaperQuote);

  useEffect(() => {
    if (node?.type === "paper" && markRef.current) {
      markRef.current.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [node?.id, node?.type, activePaperQuote]);

  if (!node) {
    const papers = project.nodes.filter((n) => n.type === "paper").length;
    const evTotal = project.nodes.filter((n) => n.type === "evidence").length;
    const evConfirmed = project.nodes.filter((n) => n.type === "evidence" && n.data.verified === true).length;
    const reviews = project.nodes.filter((n) => n.type === "review").length;
    const experiments = project.nodes.filter((n) => n.type === "experiment").length;
    return (
      <div className="ori-inspector-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <strong style={{ fontSize: 13.5 }}>Investigation Inspector</strong>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <MonoMeta>r{project.revision}</MonoMeta>
            <button type="button" className="ori-rail-mini-btn" onClick={onClose} aria-label="Close inspector">
              <X size={14} />
            </button>
          </div>
        </div>
        <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>
          Click any paper, contradiction, quote, hypothesis, review, or experiment to compare passages, check SHA-256 provenance, or verify claims.
        </p>
        <dl className="ori-dl" style={{ paddingTop: 8, borderTop: "1px solid var(--border-subtle)" }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}><dt>Literature</dt><dd><MonoMeta>{papers} papers</MonoMeta></dd></div>
          <div style={{ display: "flex", justifyContent: "space-between" }}><dt>Evidence</dt><dd><MonoMeta>{evConfirmed}/{evTotal} confirmed</MonoMeta></dd></div>
          <div style={{ display: "flex", justifyContent: "space-between" }}><dt>Reviews</dt><dd><MonoMeta>{reviews} / 3 panel</MonoMeta></dd></div>
          <div style={{ display: "flex", justifyContent: "space-between" }}><dt>Validation</dt><dd><MonoMeta>{experiments} protocols</MonoMeta></dd></div>
        </dl>
      </div>
    );
  }

  const edges = project.edges.filter((e) => e.source === node.id || e.target === node.id);
  const nodeMap = new Map(project.nodes.map((n) => [n.id, n]));
  const editable = ["hypothesis", "gap", "contradiction"].includes(node.type);

  const captureAbstractSelection = () => {
    const selected = window.getSelection()?.toString().trim();
    if (selected && typeof node.data.abstract === "string" && node.data.abstract.includes(selected)) {
      setQuoteText(selected);
    }
  };

  const contradictionSides = node.type === "contradiction" ? resolveContradictionSides(project, node) : [];
  const contradictionResolution = (node.data.resolution as ContradictionResolution) || "unresolved";
  const contradictionMeta = CONTRADICTION_RESOLUTION_LABELS[contradictionResolution] ?? CONTRADICTION_RESOLUTION_LABELS.unresolved;

  return (
    <>
      <div className="ori-inspector-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <StatusBadge tone="accent">{NODE_LABELS[node.type]}</StatusBadge>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <MonoMeta>r{project.revision}</MonoMeta>
            <button type="button" className="ori-rail-mini-btn" onClick={onClose} aria-label="Close inspector">
              <X size={14} />
            </button>
          </div>
        </div>
        {isEditing ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <input className="ori-input" value={editingTitle} onChange={(e) => setEditingTitle(e.target.value)} />
            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="ori-btn ori-btn--primary ori-btn--sm"
                disabled={busy || !editingTitle.trim()}
                onClick={() => { onUpdateNode(node.id, { title: editingTitle.trim() }); setIsEditing(false); }}
              >
                Save
              </button>
              <button type="button" className="ori-btn ori-btn--secondary ori-btn--sm" onClick={() => setIsEditing(false)}>Cancel</button>
            </div>
          </div>
        ) : (
          <h2 style={{ fontSize: 16, fontWeight: 600, lineHeight: 1.32 }}>{node.title}</h2>
        )}

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {editable && !isEditing ? (
            <button type="button" className="ori-btn ori-btn--secondary ori-btn--sm" onClick={() => { setEditingTitle(node.title); setIsEditing(true); }}>
              Edit title
            </button>
          ) : null}
          {node.type !== "paper" ? (
            <button type="button" className="ori-btn ori-btn--ghost ori-btn--sm" disabled={busy} onClick={() => onDeleteNode(node.id)}>
              <Trash2 size={13} /> Delete
            </button>
          ) : null}
        </div>
      </div>

      {node.type === "contradiction" ? (
        <div className="ori-inspector-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <strong style={{ fontSize: 13 }}>Compare Both Passages</strong>
            <StatusBadge tone={contradictionMeta.tone}>{contradictionMeta.shortLabel}</StatusBadge>
          </div>
          {typeof node.data.description === "string" ? (
            <p style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>{node.data.description}</p>
          ) : null}
          {contradictionSides.length > 0 ? (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {contradictionSides.map((side) => (
                  <div key={side.key} className="ori-contradiction-side">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                      <MonoMeta>{side.sideLabel}</MonoMeta>
                      {side.paper?.data.year ? <MonoMeta>{side.paper.data.year}</MonoMeta> : null}
                    </div>
                    {side.paper ? <strong style={{ fontSize: 12.5 }}>{side.paper.title}</strong> : null}
                    <HighlightedSnippet abstract={side.abstract} quote={side.quote} />
                    {side.definitionNote ? (
                      <p style={{ fontSize: 12, color: "var(--text-secondary)" }}>{side.definitionNote}</p>
                    ) : null}
                    {side.paper ? (
                      <button
                        type="button"
                        className="ori-btn ori-btn--secondary ori-btn--sm"
                        onClick={() => onJumpToPassage(side.paper!.id, side.quote)}
                      >
                        Jump to passage <ArrowUpRight size={12} />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="ori-btn ori-btn--secondary ori-btn--sm"
                onClick={() => compareDialogRef.current?.showModal()}
              >
                <Columns2 size={13} /> Wide Side-by-Side View
              </button>
            </>
          ) : (
            <p style={{ fontSize: 12, color: "var(--text-muted)" }}>
              No linked study passages recorded yet. Check Semantic Links below.
            </p>
          )}
          <div className="ori-triage-row" role="group" aria-label="Triage contradiction">
            {TRIAGE_OPTIONS.map((option) => (
              <button
                key={option}
                type="button"
                disabled={busy}
                className={`ori-chip-btn${contradictionResolution === option ? " ori-chip-btn--active" : ""}`}
                onClick={() => onUpdateNode(node.id, { data: { resolution: option } })}
              >
                {CONTRADICTION_RESOLUTION_LABELS[option].shortLabel}
              </button>
            ))}
          </div>

          <dialog ref={compareDialogRef} className="ori-dialog ori-dialog--wide" aria-label="Side-by-side contradiction comparison">
            <div className="ori-dialog-head">
              <div>
                <h2>{node.title}</h2>
                <p style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 2 }}>
                  Inspect both exact passages inside their full immutable abstracts to check definitions and conditions.
                </p>
              </div>
              <button type="button" className="ori-icon-btn" onClick={() => compareDialogRef.current?.close()} aria-label="Close comparison">
                <X size={16} />
              </button>
            </div>
            <div className="ori-dialog-body">
              <div className="ori-contradiction-grid">
                {contradictionSides.map((side) => {
                  const fullSplit = splitAbstractAroundQuote(side.abstract, side.quote);
                  return (
                    <div key={side.key} className="ori-contradiction-side">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                        <MonoMeta>{side.sideLabel}</MonoMeta>
                        {side.paper?.data.venue ? <MonoMeta>{side.paper.data.venue}</MonoMeta> : null}
                      </div>
                      {side.paper ? <strong style={{ fontSize: 15 }}>{side.paper.title}</strong> : null}
                      {fullSplit ? (
                        <p className="ori-contradiction-quote">
                          {fullSplit.before}
                          <mark className="ori-abstract-mark">{fullSplit.match}</mark>
                          {fullSplit.after}
                        </p>
                      ) : side.abstract ? (
                        <p className="ori-contradiction-quote">{side.abstract}</p>
                      ) : side.quote ? (
                        <p className="ori-contradiction-quote">&ldquo;{side.quote}&rdquo;</p>
                      ) : null}
                      {side.definitionNote ? (
                        <p style={{ fontSize: 12.5, color: "var(--text-secondary)" }}><strong>Protocol / definition:</strong> {side.definitionNote}</p>
                      ) : null}
                      {side.paper ? (
                        <button
                          type="button"
                          className="ori-btn ori-btn--secondary ori-btn--sm"
                          onClick={() => {
                            compareDialogRef.current?.close();
                            onJumpToPassage(side.paper!.id, side.quote);
                          }}
                        >
                          Jump to paper in inspector <ArrowUpRight size={12} />
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="ori-dialog-foot">
              <div className="ori-triage-row">
                <MonoMeta>Classification:</MonoMeta>
                {TRIAGE_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    disabled={busy}
                    className={`ori-chip-btn${contradictionResolution === option ? " ori-chip-btn--active" : ""}`}
                    onClick={() => onUpdateNode(node.id, { data: { resolution: option } })}
                  >
                    {CONTRADICTION_RESOLUTION_LABELS[option].shortLabel}
                  </button>
                ))}
              </div>
              <button type="button" className="ori-btn ori-btn--primary ori-btn--sm" onClick={() => compareDialogRef.current?.close()}>Done</button>
            </div>
          </dialog>
        </div>
      ) : null}

      {node.type === "evidence" ? (
        <div className="ori-inspector-card">
          <strong style={{ fontSize: 13 }}>
            {node.data.verified ? "Human-confirmed evidence" : node.data.verificationStatus === "rejected" ? "Rejected evidence" : "Unverified evidence"}
          </strong>
          <p style={{ fontSize: 12, color: "var(--text-secondary)" }}>
            SHA-256 verified against the immutable abstract snapshot.
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {typeof node.data.paperId === "string" ? (
              <button
                type="button"
                className="ori-btn ori-btn--secondary ori-btn--sm"
                onClick={() => onJumpToPassage(node.data.paperId!, node.data.quote)}
              >
                Jump to passage <ArrowUpRight size={12} />
              </button>
            ) : null}
            {!node.data.verified ? (
              <button type="button" className="ori-btn ori-btn--primary ori-btn--sm" disabled={busy} onClick={() => onEvidenceAction(node.id, "confirm")}>
                <CheckCircle2 size={13} /> Confirm
              </button>
            ) : (
              <button type="button" className="ori-btn ori-btn--secondary ori-btn--sm" disabled={busy} onClick={() => onEvidenceAction(node.id, "unconfirm")}>
                Unconfirm
              </button>
            )}
            <button type="button" className="ori-btn ori-btn--ghost ori-btn--sm" disabled={busy} onClick={() => onEvidenceAction(node.id, "reject")}>
              Reject
            </button>
          </div>
        </div>
      ) : null}

      {node.type === "paper" && paperAbstract && paperAbstract.trim() ? (
        <div className="ori-inspector-card">
          <strong style={{ fontSize: 13 }}>Immutable Abstract &amp; Evidence Anchoring</strong>
          <p style={{ fontSize: 12, color: "var(--text-secondary)" }}>
            {highlightedAbstractSplit
              ? "Highlighted passage shown below. Select any text to anchor a new verified quote."
              : "Select text inside the immutable abstract below to anchor a human-verified passage."}
          </p>
          <div
            onMouseUp={captureAbstractSelection}
            style={{ padding: 12, borderRadius: 10, background: "var(--bg-subtle)", fontSize: 13, lineHeight: 1.55, maxHeight: 220, overflowY: "auto" }}
          >
            {highlightedAbstractSplit ? (
              <>
                {highlightedAbstractSplit.before}
                <mark ref={markRef} className="ori-abstract-mark">{highlightedAbstractSplit.match}</mark>
                {highlightedAbstractSplit.after}
              </>
            ) : (
              paperAbstract
            )}
          </div>
          <input
            className="ori-input"
            placeholder="Label (optional)"
            value={quoteTitle}
            onChange={(e) => setQuoteTitle(e.target.value)}
          />
          <textarea
            className="ori-textarea"
            style={{ minHeight: 68 }}
            placeholder="Exact passage from abstract..."
            value={quoteText}
            onChange={(e) => setQuoteText(e.target.value)}
          />
          <button
            type="button"
            className="ori-btn ori-btn--primary ori-btn--sm"
            disabled={busy || quoteText.trim().length < 8}
            onClick={() => {
              onAddManualEvidence(node.id, quoteText.trim(), quoteTitle.trim() || undefined);
              setQuoteText("");
              setQuoteTitle("");
            }}
          >
            <CheckCircle2 size={13} /> Anchor &amp; Confirm Passage
          </button>
        </div>
      ) : null}

      <div className="ori-inspector-card">
        <strong style={{ fontSize: 13 }}>Canonical Data</strong>
        <dl className="ori-dl">
          <div><dt>Node ID</dt><dd><MonoMeta>{node.id}</MonoMeta></dd></div>
          {Object.entries(node.data)
            .filter(([k, v]) => v !== undefined && v !== null && v !== "" && k !== "pages")
            .map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>
                  {k === "fullText" && typeof v === "string"
                    ? `${v.slice(0, 320)}… (${v.length} chars)`
                    : typeof v === "object"
                      ? <pre>{JSON.stringify(v, null, 2)}</pre>
                      : String(v)}
                </dd>
              </div>
            ))}
        </dl>
      </div>

      <div className="ori-inspector-card">
        <strong style={{ fontSize: 13 }}>Semantic Links ({edges.length})</strong>
        {edges.length ? (
          <ul style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {edges.map((edge) => {
              const otherId = edge.source === node.id ? edge.target : edge.source;
              const other = nodeMap.get(otherId);
              return (
                <li key={edge.id} style={{ fontSize: 13, display: "flex", flexDirection: "column", gap: 3 }}>
                  <StatusBadge tone={edge.type === "contradicts" ? "danger" : "neutral"}>{edge.type}</StatusBadge>
                  {other ? (
                    <button type="button" className="ori-text-link" style={{ fontSize: 13 }} onClick={() => onSelectNode(other.id)}>{other.title}</button>
                  ) : <MonoMeta>{otherId}</MonoMeta>}
                </li>
              );
            })}
          </ul>
        ) : <p style={{ fontSize: 13, color: "var(--text-muted)" }}>No connected edges.</p>}
      </div>
    </>
  );
}
