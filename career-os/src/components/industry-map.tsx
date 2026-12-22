"use client";
// 業界間のつながりを可視化するネットワーク図 (大分類同士の関連)
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { INDUSTRY_MAP, TOP_INDUSTRIES, topOf } from "@/lib/industries-data";

export function IndustryMap({ counts }: { counts: Record<string, number> }) {
  const router = useRouter();
  const [focus, setFocus] = useState<string | null>(null);
  const W = 760, H = 520, cx = W / 2, cy = H / 2, R = 200;
  const nodes = useMemo(() => TOP_INDUSTRIES.map((t, i) => {
    const a = (i / TOP_INDUSTRIES.length) * Math.PI * 2 - Math.PI / 2;
    return { id: t.id, name: t.name, x: cx + R * Math.cos(a) * 1.25, y: cy + R * Math.sin(a) };
  }), [cx, cy]);
  const edges = useMemo(() => {
    const set = new Set<string>();
    const out: [string, string][] = [];
    for (const i of Object.values(INDUSTRY_MAP)) {
      const a = topOf(i.id);
      for (const r of i.related) {
        const b = topOf(r);
        if (a === b) continue;
        const k = [a, b].sort().join("|");
        if (!set.has(k)) { set.add(k); out.push([a, b]); }
      }
    }
    return out;
  }, []);
  const pos = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const neighbors = new Set(focus ? edges.filter((e) => e.includes(focus)).flat() : []);
  const max = Math.max(1, ...Object.values(counts));

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="業界のつながり図">
        {edges.map(([a, b]) => {
          const on = focus && (a === focus || b === focus);
          return <line key={a + b} x1={pos[a].x} y1={pos[a].y} x2={pos[b].x} y2={pos[b].y}
            stroke={on ? "#2a4262" : "#cbd5e1"} strokeWidth={on ? 2 : 1} opacity={focus && !on ? 0.25 : 1} />;
        })}
        {nodes.map((n) => {
          const dim = focus && n.id !== focus && !neighbors.has(n.id);
          const r = 16 + (counts[n.id] ?? 0) / max * 14;
          return (
            <g key={n.id} transform={`translate(${n.x},${n.y})`} className="cursor-pointer" opacity={dim ? 0.3 : 1}
              onMouseEnter={() => setFocus(n.id)} onMouseLeave={() => setFocus(null)} onFocus={() => setFocus(n.id)} onBlur={() => setFocus(null)}
              onClick={() => router.push(`/industries/${n.id}`)} tabIndex={0} role="link" aria-label={`${n.name}（登録企業${counts[n.id] ?? 0}社）`}
              onKeyDown={(e) => e.key === "Enter" && router.push(`/industries/${n.id}`)}>
              <circle r={r} fill={n.id === focus ? "#1e3a5f" : "#e3e9f1"} stroke="#375378" strokeWidth={1} />
              <text y={4} textAnchor="middle" fontSize={11} fill={n.id === focus ? "#fff" : "#142844"} fontWeight={600}>{counts[n.id] ?? 0}</text>
              <text y={r + 14} textAnchor="middle" fontSize={12} fill="#1b2430">{n.name}</text>
            </g>
          );
        })}
      </svg>
      <p className="text-center text-[11px] text-muted">円の数字は企業データベースに登録済みの企業数。業界にカーソルを合わせると関連業界を強調表示、クリックで業界ページへ移動します。</p>
    </div>
  );
}
