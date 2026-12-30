"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight, BookOpen, ChartNoAxesCombined, CircleHelp, ClipboardCheck,
  FileText, FlaskConical, GitFork, Lightbulb, MapPin, Network, Quote, X,
} from "lucide-react";
import { NODE_LABELS } from "../packages/contracts";
import type { NodeType, ResearchNode, ResearchProject } from "../packages/contracts";

const kinds = {
  paper: { icon: FileText, color: "blue", label: "Paper" },
  evidence: { icon: Quote, color: "teal", label: "Evidence" },
  contradiction: { icon: GitFork, color: "orange", label: "Conflict" },
  gap: { icon: CircleHelp, color: "pink", label: "Gap" },
  hypothesis: { icon: Lightbulb, color: "violet", label: "Hypothesis" },
  review: { icon: ClipboardCheck, color: "blue", label: "Review" },
  experiment: { icon: FlaskConical, color: "teal", label: "Experiment" },
  result: { icon: ChartNoAxesCombined, color: "blue", label: "Result" },
  lab: { icon: MapPin, color: "pink", label: "Lab" },
};

type Point = { x: number; y: number; nodes: ResearchNode[]; label: string };

// Keep the overview readable as the library grows. Only actual project edges
// are drawn, even when several nodes share a marker.
function layout(project: ResearchProject, compact: boolean) {
  const compactPositions: Record<NodeType, [number, number]> = {
    paper: [12, 15], evidence: [37, 15], contradiction: [61, 29], gap: [86, 15],
    hypothesis: [86, 46], review: [86, 77], experiment: [60, 77], result: [34, 77], lab: [11, 77],
  };
  const columns: NodeType[][] = [
    ["paper"], ["evidence"], ["contradiction"], ["gap"], ["hypothesis"], ["review", "experiment"], ["result", "lab"],
  ];
  const groups = columns.map(column => column.flatMap(type => {
    const nodes = project.nodes.filter(n => n.type === type);
    if (!nodes.length) return [];
    if ((type === "paper" || type === "evidence") && nodes.length === 2) return nodes.map(n => [n]);
    return [nodes];
  })).filter(column => column.length);
  const points: Point[] = [];
  groups.forEach((column, i) => {
    column.forEach((nodes, j) => {
      const { type } = nodes[0];
      const spread = Math.min(84, (groups.length - 1) * 22);
      const x = 50 + spread * (i / Math.max(groups.length - 1, 1) - 0.5);
      const y = column.length > 1 ? 24 + 46 * j
        : type === "gap" ? 22 : type === "contradiction" ? 57 : type === "result" ? 52 : 46;
      const number = nodes.length > 1 ? " · " + nodes.length
        : column.length > 1 && column[0][0].type === type && column[1][0].type === type ? " " + (j + 1) : "";
      const [cx, cy] = compactPositions[type];
      const offset = type === "paper" || type === "evidence" ? (column.length === 1 ? 14 : 30 * j) : 0;
      points.push({ x: compact ? cx : x, y: compact ? cy + offset : y, nodes, label: kinds[type].label + number });
    });
  });
  const positions = new Map(points.flatMap(p => p.nodes.map(n => [n.id, p] as const)));
  const paths = new Set<string>();
  for (const edge of project.edges) {
    const a = positions.get(edge.source);
    const b = positions.get(edge.target);
    if (!a || !b || a === b) continue;
    const mid = (a.x + b.x) / 2;
    paths.add(`M ${a.x} ${a.y} C ${mid} ${a.y}, ${mid} ${b.y}, ${b.x} ${b.y}`);
  }
  return { points, paths };
}

export function EvidenceMap({ project, onSelectNode, onExpand, onFindPapers }: {
  project: ResearchProject;
  onSelectNode: (id: string) => void;
  onExpand: () => void;
  onFindPapers: () => void;
}) {
  const [group, setGroup] = useState<NodeType>();
  const scene = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  const hasNodes = project.nodes.length > 0;
  useEffect(() => {
    const element = scene.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setCompact(entry.contentRect.width < 540));
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasNodes]);
  const { points, paths } = layout(project, compact);
  if (!points.length) return (
    <div className="map-empty">
      <BookOpen size={23} />
      <strong>Start with a source</strong>
      <p>Search for papers or import a PDF to begin connecting claims and evidence.</p>
      <button className="ori-btn ori-btn--secondary ori-btn--sm" onClick={onFindPapers}>Find papers <ArrowUpRight size={14} /></button>
    </div>
  );
  return (
    <section className="evidence-map" aria-label="Evidence map">
      <div className="map-head">
        <Network size={16} />
        <h2>Evidence map</h2>
        <span>{project.nodes.length} nodes · {project.edges.length} links</span>
        <button onClick={onExpand}>Open graph <ArrowUpRight size={14} /></button>
      </div>
      <div className="map-scroll" ref={scene}>
        <div className="map-scene" style={compact ? { height: 276 } : undefined}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {Array.from(paths, path => <path key={path} d={path} fill="none" vectorEffect="non-scaling-stroke" />)}
          </svg>
          {points.map(({ x, y, nodes, label }) => {
            const node = nodes[0];
            const { icon: Icon, color } = kinds[node.type];
            const multiple = nodes.length > 1;
            const title = multiple ? `Browse ${nodes.length} items · ${NODE_LABELS[node.type]}` : node.title;
            return (
              <button key={node.id} className={`map-marker tone-${color}`} title={title}
                aria-label={label + ", " + title}
                style={{ left: x + "%", top: y + "%" }}
                onClick={() => multiple ? setGroup(node.type) : onSelectNode(node.id)}>
                <Icon size={18} strokeWidth={1.9} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>
      {group && (
        <div className="map-group" onKeyDown={e => { if (e.key === "Escape") setGroup(undefined); }}>
          <div><strong>{NODE_LABELS[group]}</strong>
            <button autoFocus aria-label="Back to evidence map" className="ori-rail-mini-btn" onClick={() => setGroup(undefined)}><X size={15} /></button>
          </div>
          {project.nodes.filter(n => n.type === group).map(n => (
            <button className="ori-text-link" key={n.id} onClick={() => { onSelectNode(n.id); setGroup(undefined); }}>{n.title}</button>
          ))}
        </div>
      )}
    </section>
  );
}
