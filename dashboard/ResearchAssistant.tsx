"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUp, ChevronRight, Compass, FilePenLine, FlaskConical, LoaderCircle, Paperclip,
  Plus, ShieldCheck, Sparkles, Square, X,
} from "lucide-react";
import { NODE_LABELS } from "../packages/contracts";
import type { ResearchProject } from "../packages/contracts";
import type { DashboardProps } from "./ResearchDashboard";

type Props = Pick<DashboardProps, "onContinue" | "busy" | "onTriggerReviewPanel" | "onSynthesizeExperiment" |
  "onViewChange" | "telemetry" | "streamingDelta" | "onStop"> & {
  project: ResearchProject;
  active: boolean;
  visible: boolean;
};

function timestamp(time: string) {
  const date = new Date(time);
  return Number.isFinite(date.getTime())
    ? date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC" : time;
}

export function ResearchAssistant({
  project, busy, active, visible, onContinue, onTriggerReviewPanel, onSynthesizeExperiment,
  onViewChange, telemetry, streamingDelta, onStop,
}: Props) {
  const [draft, setDraft] = useState("");
  const [contextId, setContextId] = useState("");
  const thread = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const context = project.nodes.find(n => n.id === contextId);
  const prefix = context ? `[${NODE_LABELS[context.type]} · ${context.id}] ${context.title}\n\n` : "";
  const canSend = !busy && !active && draft.trim().length >= 3 && prefix.length + draft.length <= 4000;

  useEffect(() => {
    const box = thread.current;
    if (visible && box && follow.current) box.scrollTop = box.scrollHeight;
  }, [visible, project.messages?.length, streamingDelta, active]);

  function send() {
    if (!canSend) return;
    follow.current = true;
    onContinue(prefix + draft.trim());
    setContextId("");
    setDraft("");
  }

  return (
    <div className="assistant" hidden={!visible}>
      <div className="assistant-thread" role="log" aria-label="Research dialogue" ref={thread}
        onScroll={e => {
          const el = e.currentTarget;
          follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 56;
        }}>
        {!project.messages?.length && !active && (
          <div className="assistant-empty">
            <Sparkles size={22} />
            <strong>Ask about this project</strong>
            <p>Compare sources, challenge a claim or explore a new question.</p>
          </div>
        )}
        {project.messages?.map(msg => {
          const user = msg.role === "user";
          return (
            <article key={msg.id} className={user ? "message from-user" : "message"}>
              <header title={msg.stage}>
                {!user && <Sparkles size={15} />}
                <strong>{user ? "You" : msg.role === "system" ? "System" : "Research assistant"}</strong>
                <time dateTime={msg.createdAt}>{timestamp(msg.createdAt)}</time>
              </header>
              <p>{msg.content}</p>
            </article>
          );
        })}
        {(active || streamingDelta) && (
          <article className="message">
            <header><LoaderCircle size={15} className="ori-spin" /><strong>{telemetry.stage || "Researching…"}</strong></header>
            <p>{streamingDelta}</p>
          </article>
        )}
        <div className="quick-actions">
          <h3>Quick actions</h3>
          <button disabled={busy || active} onClick={onTriggerReviewPanel} title="Run Independent Review Panel">
            <ShieldCheck size={16} />Run independent review<ChevronRight size={14} />
          </button>
          <button disabled={busy || active} onClick={() => onSynthesizeExperiment()} title="Design validation experiment">
            <FlaskConical size={16} />Design experiment<ChevronRight size={14} />
          </button>
          <button onClick={() => onViewChange("manuscript")} aria-label="Open writing studio">
            <FilePenLine size={16} />Draft manuscript<ChevronRight size={14} />
          </button>
        </div>
      </div>
      <form className="ask-box" onSubmit={e => { e.preventDefault(); send(); }}>
        {context && (
          <button type="button" className="ask-context" title={context.title} aria-label="Remove reference" onClick={() => setContextId("")}>
            <Paperclip size={13} /><span>{context.title}</span><X size={12} />
          </button>
        )}
        <textarea rows={2} id="ori-followup-input" aria-label="Follow-up question or pushback"
          placeholder="Ask a follow-up…" value={draft} maxLength={4000} onChange={e => setDraft(e.target.value)}
          onKeyDown={e => {
            if (!e.nativeEvent.isComposing && e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }} />
        <div className="ask-tools">
          {project.nodes.length > 0 && (
            <label className="reference-picker" title="Reference a project item">
              <Plus size={17} />
              <select aria-label="Reference a project item" value={contextId} onChange={e => setContextId(e.target.value)}>
                <option value="">No reference</option>
                {project.nodes.map(n => <option key={n.id} value={n.id}>{NODE_LABELS[n.type]} · {n.title.slice(0, 75)}</option>)}
              </select>
            </label>
          )}
          {prefix.length + draft.length > 3900 ? (
            <span>{4000 - prefix.length - draft.length} characters left</span>
          ) : (
            <span><Compass size={14} />{project.mode === "autonomous" ? "Autonomous" : "Guided"}</span>
          )}
          {active ? (
            <button type="button" className="send-btn" aria-label="Stop research" onClick={onStop} disabled={busy}><Square size={13} fill="currentColor" /></button>
          ) : (
            <button type="submit" className="send-btn" disabled={!canSend} aria-label="Send" title="Send (Enter)"><ArrowUp size={18} strokeWidth={2.4} /></button>
          )}
        </div>
      </form>
    </div>
  );
}
