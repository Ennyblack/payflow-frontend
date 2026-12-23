"use client";

import { useI18n } from "@/i18n/provider";
import { useReducedMotion } from "@/lib/useReducedMotion";
import { useId, useMemo, useState } from "react";
import type { TokenMeta } from "@/lib/format";
import { buildVaultBalanceHistory, type VaultBalancePoint } from "@/lib/vault";
import { CHART_PALETTE } from "@/lib/chart-theme";

const WIDTH = 640;
const HEIGHT = 180;
const PADDING = 6;

export function VaultBalanceChart({
  currentBalance,
  vaultEvents,
  meta,
}: {
  currentBalance: bigint;
  vaultEvents: Array<{ timestamp?: number | null; type: string; amount?: string | null }> | null;
  meta: TokenMeta;
}) {
  const { formatAmount, t: tr } = useI18n();
  const tableId = useId();
  const reducedMotion = useReducedMotion();
  const [hoveredPoint, setHoveredPoint] = useState<VaultBalancePoint | null>(null);

  const points = useMemo(
    () => buildVaultBalanceHistory(currentBalance, vaultEvents),
    [currentBalance, vaultEvents],
  );

  const { scaled, maxVal } = useMemo(() => {
    if (points.length === 0) return { scaled: [], maxVal: 1n };
    let max = 1n;
    for (const p of points) {
      if (p.balance > max) max = p.balance;
    }
    const usableHeight = HEIGHT - PADDING * 2;
    const usableWidth = WIDTH - PADDING * 2;
    const minTs = points[0]!.timestamp;
    const maxTs = points[points.length - 1]!.timestamp;
    const spanTs = maxTs === minTs ? 1 : maxTs - minTs;

    const s = points.map((p) => {
      const x = PADDING + ((p.timestamp - minTs) / spanTs) * usableWidth;
      const y = HEIGHT - PADDING - (Number(p.balance) / Number(max)) * usableHeight;
      return { x, y, point: p };
    });
    return { scaled: s, maxVal: max };
  }, [points]);

  const polylinePoints = scaled.map((s) => `${s.x},${s.y}`).join(" ");

  return (
    <div className="space-y-3 panel">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="label">{tr("Vault balance over the last 30 days")}</div>
          <div className="text-xl font-semibold tabular-nums">
            {formatAmount(currentBalance, meta)}
          </div>
        </div>
        {hoveredPoint && (
          <div className="text-xs text-muted tabular-nums rounded border border-edge bg-fg/5 px-2 py-1">
            <span className="font-medium text-fg">{hoveredPoint.date}:</span> {hoveredPoint.eventLabel} ({formatAmount(hoveredPoint.balance, meta)})
          </div>
        )}
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className={`h-44 w-full ${reducedMotion ? "transition-none" : ""}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={tr("Vault balance over time chart")}
        >
          <line
            x1={0}
            x2={WIDTH}
            y1={HEIGHT - PADDING}
            y2={HEIGHT - PADDING}
            className="stroke-edge"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
          {scaled.length > 1 && (
            <polyline
              points={polylinePoints}
              fill="none"
              stroke={CHART_PALETTE[0]}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          )}
          {scaled.map((s, index) => (
            <circle
              key={index}
              cx={s.x}
              cy={s.y}
              r={4}
              fill={CHART_PALETTE[0]}
              className="cursor-pointer hover:scale-125 transition-transform"
              onMouseEnter={() => setHoveredPoint(s.point)}
              onMouseLeave={() => setHoveredPoint(null)}
              tabIndex={0}
              role="region"
              aria-label={`${s.point.date}: ${s.point.eventLabel}`}
            />
          ))}
        </svg>
      </div>

      <details className="text-sm">
        <summary className="cursor-pointer text-muted hover:text-fg">{tr("Show balance history as a table")}</summary>
        <div className="mt-3 overflow-x-auto" id={tableId}>
          <table className="w-full text-start text-sm">
            <thead>
              <tr className="border-b border-edge text-xs uppercase tracking-wide text-muted">
                <th scope="col" className="py-1.5 pe-3 font-medium">{tr("Date")}</th>
                <th scope="col" className="py-1.5 pe-3 font-medium">{tr("Event")}</th>
                <th scope="col" className="py-1.5 font-medium text-end">{tr("Balance")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-edge">
              {points.map((p, i) => (
                <tr key={i}>
                  <td className="py-2 pe-3 tabular-nums text-muted">{p.date}</td>
                  <td className="py-2 pe-3 font-medium text-fg">{p.eventLabel}</td>
                  <td className="py-2 tabular-nums text-end font-semibold text-fg">{formatAmount(p.balance, meta)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
