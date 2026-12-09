import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { ChannelProfile } from '../types/studio';

interface AnalyticsProjectionStudioProps {
  profile: ChannelProfile;
  onUpdateProfile: (patch: Partial<ChannelProfile>) => void;
  onRegisterPrimaryAction: (fn: (() => void) | null) => void;
}

type HorizonDays = 30 | 90 | 180 | 365;

interface ProjectionPoint {
  step: number;
  day: number;
  label: string;
  baselineSubs: number;
  acceleratedSubs: number;
  dailyBaselineGain: number;
  dailyAcceleratedGain: number;
  cumulativeLift: number;
}

interface OverlayLever {
  id: 'midrollOverlay' | 'thumbnailCtr' | 'endScreen' | 'smartLink';
  label: string;
  detail: string;
  conversionBoost: number; // fractional multiplier on view-to-sub conversion
  viewVelocityBoost: number; // fractional multiplier on monthly views
}

const OVERLAY_LEVERS: OverlayLever[] = [
  {
    id: 'midrollOverlay',
    label: 'Subscribe + Bell Video Overlay',
    detail: '+24% view-to-subscriber conversion during mid-roll peak',
    conversionBoost: 0.24,
    viewVelocityBoost: 0.04,
  },
  {
    id: 'thumbnailCtr',
    label: 'Thumbnail Lab High-CTR Framing',
    detail: '+18% click-through view velocity from feed impressions',
    conversionBoost: 0.05,
    viewVelocityBoost: 0.18,
  },
  {
    id: 'endScreen',
    label: '20s End-Screen Dual Layout',
    detail: '+12% multi-video binge session conversion',
    conversionBoost: 0.12,
    viewVelocityBoost: 0.07,
  },
  {
    id: 'smartLink',
    label: 'One-Click ?sub_confirmation=1 Link',
    detail: '+8% direct conversion from descriptions, bios & QR cards',
    conversionBoost: 0.08,
    viewVelocityBoost: 0.03,
  },
];

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (n >= 10_000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return Math.round(n).toLocaleString('en-US');
}

function formatDateOffset(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export const AnalyticsProjectionStudio: React.FC<AnalyticsProjectionStudioProps> = ({
  profile,
  onUpdateProfile,
  onRegisterPrimaryAction,
}) => {
  const [horizon, setHorizon] = useState<HorizonDays>(90);
  const [monthlyViews, setMonthlyViews] = useState<number>(45000);
  const [uploadsPerWeek, setUploadsPerWeek] = useState<number>(2);
  const [baselineConvPct, setBaselineConvPct] = useState<number>(1.2);
  const [enabledLevers, setEnabledLevers] = useState<Record<OverlayLever['id'], boolean>>({
    midrollOverlay: true,
    thumbnailCtr: true,
    endScreen: true,
    smartLink: true,
  });

  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const toggleLever = (id: OverlayLever['id']) => {
    setEnabledLevers((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleResetModel = () => {
    setHorizon(90);
    setMonthlyViews(45000);
    setUploadsPerWeek(2);
    setBaselineConvPct(1.2);
    setEnabledLevers({
      midrollOverlay: true,
      thumbnailCtr: true,
      endScreen: true,
      smartLink: true,
    });
  };

  const model = useMemo(() => {
    const startSubs = Math.max(0, profile.subscriberCount);
    const goalSubs = Math.max(startSubs + 100, profile.subscriberGoal);

    let totalConvBoost = 0;
    let totalViewBoost = 0;
    OVERLAY_LEVERS.forEach((lever) => {
      if (enabledLevers[lever.id]) {
        totalConvBoost += lever.conversionBoost;
        totalViewBoost += lever.viewVelocityBoost;
      }
    });

    // Upload consistency compounding factor (subtle realistic compounding over time)
    const uploadMomentum = 1 + (uploadsPerWeek - 1) * 0.045;
    const baseDailyViews = (monthlyViews / 30) * uploadMomentum;
    const baseRate = baselineConvPct / 100;
    const accRate = baseRate * (1 + totalConvBoost);

    const sampleCount = horizon === 30 ? 15 : horizon === 90 ? 18 : horizon === 180 ? 18 : 24;
    const points: ProjectionPoint[] = [];

    // Compute day-by-day trajectory for exact milestone ETA & sampled SVG coordinates
    let curBase = startSubs;
    let curAcc = startSubs;
    let baselineGoalDay: number | null = startSubs >= goalSubs ? 0 : null;
    let acceleratedGoalDay: number | null = startSubs >= goalSubs ? 0 : null;

    const dailySeries: {
      day: number;
      base: number;
      acc: number;
      dailyBase: number;
      dailyAcc: number;
    }[] = [{ day: 0, base: startSubs, acc: startSubs, dailyBase: 0, dailyAcc: 0 }];

    const maxSimDays = 365;
    for (let d = 1; d <= maxSimDays; d++) {
      // Modest organic growth curve as catalog expands
      const catalogFactor = 1 + (d / 365) * (0.14 + uploadsPerWeek * 0.035);
      // Slight accelerating compound effect as higher CTR + engagement lifts recommendations
      const accCompoundFactor = 1 + (d / 365) * (0.14 + uploadsPerWeek * 0.035 + totalViewBoost * 0.35);

      const dailyBaseGain = baseDailyViews * catalogFactor * baseRate;
      const dailyAccGain = baseDailyViews * (1 + totalViewBoost) * accCompoundFactor * accRate;

      curBase += dailyBaseGain;
      curAcc += dailyAccGain;

      if (baselineGoalDay === null && curBase >= goalSubs) baselineGoalDay = d;
      if (acceleratedGoalDay === null && curAcc >= goalSubs) acceleratedGoalDay = d;

      dailySeries.push({
        day: d,
        base: Math.round(curBase),
        acc: Math.round(curAcc),
        dailyBase: Math.round(dailyBaseGain),
        dailyAcc: Math.round(dailyAccGain),
      });
    }

    for (let i = 0; i <= sampleCount; i++) {
      const day = Math.round((i / sampleCount) * horizon);
      const snap = dailySeries[day];
      points.push({
        step: i,
        day,
        label: day === 0 ? 'Today' : formatDateOffset(day),
        baselineSubs: snap.base,
        acceleratedSubs: snap.acc,
        dailyBaselineGain: snap.dailyBase,
        dailyAcceleratedGain: snap.dailyAcc,
        cumulativeLift: snap.acc - snap.base,
      });
    }

    const endSnap = dailySeries[horizon];
    const baseNetGain = Math.max(1, endSnap.base - startSubs);
    const accNetGain = endSnap.acc - startSubs;
    const extraSubs = endSnap.acc - endSnap.base;
    const liftPct = Math.round((extraSubs / baseNetGain) * 100);

    const checkpoints = ([30, 90, 180, 365] as HorizonDays[]).map((d) => {
      const s = dailySeries[d];
      const delta = s.acc - s.base;
      const bGain = Math.max(1, s.base - startSubs);
      return {
        days: d,
        label: d === 365 ? '1 Year' : `${d} Days`,
        baseline: s.base,
        accelerated: s.acc,
        extra: delta,
        liftPct: Math.round((delta / bGain) * 100),
      };
    });

    return {
      points,
      startSubs,
      goalSubs,
      endBaseline: endSnap.base,
      endAccelerated: endSnap.acc,
      extraSubs,
      liftPct,
      accNetGain,
      baseRatePct: baselineConvPct,
      accRatePct: Number((accRate * 100).toFixed(2)),
      baselineGoalDay,
      acceleratedGoalDay,
      checkpoints,
      activeLeverCount: Object.values(enabledLevers).filter(Boolean).length,
    };
  }, [
    baselineConvPct,
    enabledLevers,
    horizon,
    monthlyViews,
    profile.subscriberCount,
    profile.subscriberGoal,
    uploadsPerWeek,
  ]);

  const handleExportCsv = useCallback(() => {
    const header = [
      'Day',
      'Date',
      'Baseline Subscribers',
      'With SubCraft Overlays',
      'Estimated Extra Subscribers',
      'Est. Daily Gain (Baseline)',
      'Est. Daily Gain (SubCraft)',
    ];
    const rows = model.points.map((pt) => [
      pt.day,
      pt.label,
      pt.baselineSubs,
      pt.acceleratedSubs,
      pt.cumulativeLift,
      pt.dailyBaselineGain,
      pt.dailyAcceleratedGain,
    ]);
    const csv = [header, ...rows].map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(profile.handle || 'channel').replace(/^@/, '')}-subscriber-projection-${horizon}d.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    setExportNotice(`Exported ${horizon}-day projection report (.csv).`);
    window.setTimeout(() => setExportNotice(null), 3500);
  }, [horizon, model.points, profile.handle]);

  useEffect(() => {
    onRegisterPrimaryAction(() => handleExportCsv());
    return () => onRegisterPrimaryAction(null);
  }, [handleExportCsv, onRegisterPrimaryAction]);

  // SVG chart geometry
  const svgW = 860;
  const svgH = 340;
  const pad = { top: 24, right: 24, bottom: 42, left: 64 };
  const plotW = svgW - pad.left - pad.right;
  const plotH = svgH - pad.top - pad.bottom;

  const yMin = Math.floor(model.startSubs * 0.95);
  const rawMax = Math.max(
    model.endAccelerated,
    model.goalSubs <= model.endAccelerated * 1.15 ? model.goalSubs : 0,
    yMin + 100
  );
  const yMax = Math.ceil(rawMax * 1.08);
  const yRange = Math.max(1, yMax - yMin);

  const xForIndex = (idx: number) =>
    pad.left + (idx / Math.max(1, model.points.length - 1)) * plotW;
  const yForValue = (val: number) =>
    pad.top + plotH - ((val - yMin) / yRange) * plotH;

  const buildPath = (accessor: (p: ProjectionPoint) => number) =>
    model.points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xForIndex(i).toFixed(1)} ${yForValue(accessor(p)).toFixed(1)}`)
      .join(' ');

  const baselineLinePath = buildPath((p) => p.baselineSubs);
  const acceleratedLinePath = buildPath((p) => p.acceleratedSubs);

  // Shaded acceleration gap area between baseline and SubCraft curve
  const liftBandPath = [
    ...model.points.map(
      (p, i) => `${i === 0 ? 'M' : 'L'} ${xForIndex(i).toFixed(1)} ${yForValue(p.acceleratedSubs).toFixed(1)}`
    ),
    ...[...model.points]
      .reverse()
      .map(
        (p, ri) =>
          `L ${xForIndex(model.points.length - 1 - ri).toFixed(1)} ${yForValue(p.baselineSubs).toFixed(1)}`
      ),
    'Z',
  ].join(' ');

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(yMin + t * yRange));
  const xTickIndices = [
    0,
    Math.round((model.points.length - 1) * 0.25),
    Math.round((model.points.length - 1) * 0.5),
    Math.round((model.points.length - 1) * 0.75),
    model.points.length - 1,
  ];

  const activePoint =
    hoveredIdx !== null ? model.points[hoveredIdx] : model.points[model.points.length - 1];
  const activeIdx = hoveredIdx !== null ? hoveredIdx : model.points.length - 1;

  const showGoalLine =
    model.goalSubs > model.startSubs && model.goalSubs <= yMax && model.goalSubs >= yMin;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left 8 Columns: YouTube Studio Projection Chart + KPI Strip + Breakdown Table */}
      <div className="lg:col-span-8 space-y-6">
        {/* Main YouTube Studio Style Analytics Card */}
        <div className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
          {/* Header Bar */}
          <div className="px-6 py-4 border-b border-[#E4E7EC] flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#111318]">
                Channel Subscriber Acceleration Forecast
              </h2>
              <p className="text-xs text-[#525866] mt-0.5">
                {profile.name} · {profile.handle} · Estimated projection model ({model.activeLeverCount} of 4 SubCraft overlays active)
              </p>
            </div>

            {/* Horizon segmented control */}
            <div className="flex items-center gap-1 p-1 bg-[#F2F4F7] rounded-lg">
              {(
                [
                  { days: 30, label: '30d' },
                  { days: 90, label: '90d' },
                  { days: 180, label: '6m' },
                  { days: 365, label: '1y' },
                ] as { days: HorizonDays; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.days}
                  type="button"
                  onClick={() => {
                    setHorizon(opt.days);
                    setHoveredIdx(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-mono font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    horizon === opt.days
                      ? 'bg-white text-[#111318] shadow-xs'
                      : 'text-[#525866] hover:text-[#111318]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 4-Column YouTube Studio KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 divide-x divide-[#ECEEF2] border-b border-[#ECEEF2]">
            <div className="p-5">
              <p className="text-xs text-[#525866]">Projected Total ({horizon}d)</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#111318] mt-1">
                {formatCompact(model.endAccelerated)}
              </p>
              <p className="text-xs font-mono tabular-nums text-[#067647] font-semibold mt-1">
                +{model.extraSubs.toLocaleString('en-US')} vs baseline
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs text-[#525866]">Overlay Acceleration</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#E11D2E] mt-1">
                +{model.liftPct}%
              </p>
              <p className="text-xs text-[#525866] mt-1">
                Faster net subscriber growth
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs text-[#525866]">
                Goal ({formatCompact(model.goalSubs)}) ETA
              </p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#111318] mt-1">
                {model.acceleratedGoalDay !== null
                  ? model.acceleratedGoalDay === 0
                    ? 'Reached'
                    : `${model.acceleratedGoalDay}d`
                  : '>365d'}
              </p>
              <p className="text-xs font-mono tabular-nums text-[#525866] mt-1">
                {model.acceleratedGoalDay !== null &&
                model.baselineGoalDay !== null &&
                model.baselineGoalDay > model.acceleratedGoalDay
                  ? `${model.baselineGoalDay - model.acceleratedGoalDay}d faster than baseline`
                  : model.baselineGoalDay === null && model.acceleratedGoalDay !== null
                  ? 'Baseline >365d'
                  : 'Adjust goal in sidebar'}
              </p>
            </div>

            <div className="p-5">
              <p className="text-xs text-[#525866]">View-to-Sub Rate</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-[#111318] mt-1">
                {model.accRatePct}%
              </p>
              <p className="text-xs font-mono tabular-nums text-[#525866] mt-1">
                Up from {model.baseRatePct.toFixed(1)}% baseline
              </p>
            </div>
          </div>

          {/* Interactive SVG Projection Graph */}
          <div className="p-5 sm:p-6">
            {/* Inline Legend & Live Hover Readout */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <div className="flex flex-wrap items-center gap-5 text-xs text-[#344054]">
                <span className="inline-flex items-center gap-2 font-semibold text-[#111318]">
                  <span className="w-3.5 h-0.5 bg-[#E11D2E] rounded-full inline-block" />
                  With SubCraft Overlays
                </span>
                <span className="inline-flex items-center gap-2 text-[#525866]">
                  <span className="w-3.5 h-0.5 bg-[#98A2B3] rounded-full inline-block border-t border-dashed border-[#98A2B3]" />
                  Baseline Organic Trajectory
                </span>
                {showGoalLine && (
                  <span className="inline-flex items-center gap-2 text-[#067647]">
                    <span className="w-3.5 h-0.5 bg-[#16A34A] rounded-full inline-block" />
                    Milestone Goal ({formatCompact(model.goalSubs)})
                  </span>
                )}
              </div>

              <div className="text-xs font-mono tabular-nums text-[#525866] flex items-center gap-2.5">
                <span className="font-semibold text-[#111318]">{activePoint.label}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[#E11D2E] font-semibold">
                  {activePoint.acceleratedSubs.toLocaleString('en-US')} subs
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Baseline {activePoint.baselineSubs.toLocaleString('en-US')}
                </span>
              </div>
            </div>

            <div className="relative w-full">
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                role="img"
                aria-label="Estimated subscriber growth projection comparing baseline organic trajectory with SubCraft overlays"
                className="w-full h-auto block select-none"
                onMouseLeave={() => setHoveredIdx(null)}
              >
                <defs>
                  <linearGradient id="subcraftLiftFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#E11D2E" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#E11D2E" stopOpacity="0.03" />
                  </linearGradient>
                </defs>

                {/* Horizontal Y-Axis Gridlines & Labels */}
                {yTicks.map((val, idx) => {
                  const y = yForValue(val);
                  return (
                    <g key={idx}>
                      <line
                        x1={pad.left}
                        y1={y}
                        x2={svgW - pad.right}
                        y2={y}
                        stroke="#ECEEF2"
                        strokeWidth={1}
                      />
                      <text
                        x={pad.left - 12}
                        y={y + 4}
                        textAnchor="end"
                        fill="#667085"
                        fontSize="11"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {formatCompact(val)}
                      </text>
                    </g>
                  );
                })}

                {/* Milestone Goal Reference Line */}
                {showGoalLine && (
                  <g>
                    <line
                      x1={pad.left}
                      y1={yForValue(model.goalSubs)}
                      x2={svgW - pad.right}
                      y2={yForValue(model.goalSubs)}
                      stroke="#16A34A"
                      strokeWidth={1.5}
                      strokeDasharray="5 5"
                    />
                    <text
                      x={svgW - pad.right - 4}
                      y={yForValue(model.goalSubs) - 7}
                      textAnchor="end"
                      fill="#067647"
                      fontSize="11"
                      fontWeight="600"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      Goal: {model.goalSubs.toLocaleString('en-US')}
                    </text>
                  </g>
                )}

                {/* Shaded Acceleration Band between SubCraft and Baseline */}
                <path d={liftBandPath} fill="url(#subcraftLiftFill)" />

                {/* Baseline Curve */}
                <path
                  d={baselineLinePath}
                  fill="none"
                  stroke="#98A2B3"
                  strokeWidth={2}
                  strokeDasharray="6 5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* SubCraft Accelerated Curve */}
                <path
                  d={acceleratedLinePath}
                  fill="none"
                  stroke="#E11D2E"
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Active Hover Crosshair & Nodes */}
                <line
                  x1={xForIndex(activeIdx)}
                  y1={pad.top}
                  x2={xForIndex(activeIdx)}
                  y2={svgH - pad.bottom}
                  stroke="#D0D5DD"
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />

                <circle
                  cx={xForIndex(activeIdx)}
                  cy={yForValue(activePoint.baselineSubs)}
                  r={4.5}
                  fill="#FFFFFF"
                  stroke="#667085"
                  strokeWidth={2}
                />
                <circle
                  cx={xForIndex(activeIdx)}
                  cy={yForValue(activePoint.acceleratedSubs)}
                  r={5.5}
                  fill="#E11D2E"
                  stroke="#FFFFFF"
                  strokeWidth={2.5}
                />

                {/* X-Axis Tick Labels */}
                {xTickIndices.map((idx) => {
                  const pt = model.points[idx];
                  if (!pt) return null;
                  return (
                    <text
                      key={idx}
                      x={xForIndex(idx)}
                      y={svgH - 12}
                      textAnchor="middle"
                      fill="#667085"
                      fontSize="11"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {pt.label}
                    </text>
                  );
                })}

                {/* Invisible Hover Hit Columns */}
                {model.points.map((pt, idx) => {
                  const colW = plotW / Math.max(1, model.points.length - 1);
                  const rx = Math.max(pad.left, xForIndex(idx) - colW / 2);
                  return (
                    <rect
                      key={pt.step}
                      x={rx}
                      y={pad.top}
                      width={colW}
                      height={plotH}
                      fill="transparent"
                      className="cursor-crosshair"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onFocus={() => setHoveredIdx(idx)}
                    />
                  );
                })}
              </svg>
            </div>

            <div className="mt-4 pt-3.5 border-t border-[#ECEEF2] flex flex-wrap items-center justify-between gap-3 text-xs text-[#667085]">
              <span>
                Simulated projection for planning purposes — actual YouTube results depend on retention, topic demand, and upload consistency.
              </span>
              <button
                type="button"
                onClick={handleExportCsv}
                className="text-xs font-semibold text-[#111318] hover:text-[#E11D2E] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {exportNotice && (
            <div className="px-6 py-2.5 bg-[#ECFDF3] border-t border-[#ABEFC6] text-[#067647] text-xs font-medium">
              {exportNotice}
            </div>
          )}
        </div>

        {/* Milestone Comparison Table */}
        <div className="bg-white border border-[#E4E7EC] rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#ECEEF2] flex items-baseline justify-between gap-4">
            <h2 className="text-base font-bold text-[#111318]">
              Horizon Comparison Breakdown
            </h2>
            <span className="text-xs text-[#525866]">
              Baseline vs. SubCraft Overlay Stack
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#ECEEF2] text-xs font-semibold text-[#525866] bg-[#FAFBFD]">
                  <th className="py-3 px-6">Timeframe</th>
                  <th className="py-3 px-4 text-right">Baseline Subs</th>
                  <th className="py-3 px-4 text-right">With SubCraft</th>
                  <th className="py-3 px-4 text-right">Est. Extra Subs</th>
                  <th className="py-3 px-6 text-right">Growth Lift</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEEF2] text-sm">
                {model.checkpoints.map((row) => (
                  <tr
                    key={row.days}
                    onClick={() => setHorizon(row.days)}
                    className={`transition-colors cursor-pointer ${
                      horizon === row.days
                        ? 'bg-[#FFF5F5]/70'
                        : 'hover:bg-[#FAFBFD]'
                    }`}
                  >
                    <td className="py-3 px-6 font-semibold text-[#111318] whitespace-nowrap">
                      {row.label}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#525866]">
                      {row.baseline.toLocaleString('en-US')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#111318]">
                      {row.accelerated.toLocaleString('en-US')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#067647]">
                      +{row.extra.toLocaleString('en-US')}
                    </td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums font-semibold text-[#E11D2E]">
                      +{row.liftPct}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Right 4 Columns: Interactive Projection Assumptions & Overlay Stack */}
      <aside className="lg:col-span-4 bg-white border border-[#E4E7EC] rounded-2xl divide-y divide-[#ECEEF2]">
        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#111318]">Channel Baseline</h2>
            <button
              type="button"
              onClick={handleResetModel}
              className="text-xs font-medium text-[#667085] hover:text-[#111318] inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#475467] mb-1">
                Current Subs
              </label>
              <input
                type="number"
                min={0}
                value={profile.subscriberCount}
                onChange={(e) =>
                  onUpdateProfile({
                    subscriberCount: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D8DCE3] rounded-lg focus:outline-none focus:border-[#111318]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#475467] mb-1">
                Milestone Goal
              </label>
              <input
                type="number"
                min={10}
                value={profile.subscriberGoal}
                onChange={(e) =>
                  onUpdateProfile({
                    subscriberGoal: Math.max(10, Number(e.target.value) || 100),
                  })
                }
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#D8DCE3] rounded-lg focus:outline-none focus:border-[#111318]"
              />
            </div>
          </div>

          <div className="space-y-3.5 pt-1">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#475467]">Monthly Views</span>
                <span className="font-mono tabular-nums font-semibold text-[#111318]">
                  {monthlyViews.toLocaleString('en-US')}
                </span>
              </div>
              <input
                type="range"
                min={5000}
                max={300000}
                step={5000}
                value={monthlyViews}
                onChange={(e) => setMonthlyViews(Number(e.target.value))}
                className="studio-slider w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#475467]">Uploads per Week</span>
                <span className="font-mono tabular-nums font-semibold text-[#111318]">
                  {uploadsPerWeek} / wk
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={7}
                step={1}
                value={uploadsPerWeek}
                onChange={(e) => setUploadsPerWeek(Number(e.target.value))}
                className="studio-slider w-full"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-[#475467]">Baseline View-to-Sub Rate</span>
                <span className="font-mono tabular-nums font-semibold text-[#111318]">
                  {baselineConvPct.toFixed(1)}%
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={3.0}
                step={0.1}
                value={baselineConvPct}
                onChange={(e) => setBaselineConvPct(Number(e.target.value))}
                className="studio-slider w-full"
              />
            </div>
          </div>
        </div>

        {/* SubCraft Overlay Levers */}
        <div className="p-5 space-y-3.5">
          <div>
            <h2 className="text-sm font-bold text-[#111318]">SubCraft Growth Levers</h2>
            <p className="text-xs text-[#667085] mt-0.5">
              Toggle each studio tool to preview its modeled impact on subscriber velocity.
            </p>
          </div>

          <div className="space-y-2.5">
            {OVERLAY_LEVERS.map((lever) => {
              const checked = enabledLevers[lever.id];
              return (
                <label
                  key={lever.id}
                  className={`flex items-start gap-3 p-3 rounded-xl border transition-colors cursor-pointer ${
                    checked
                      ? 'border-[#111318] bg-[#FAFBFD]'
                      : 'border-[#E4E7EC] bg-white hover:border-[#C5CBD5]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleLever(lever.id)}
                    className="mt-0.5 w-4 h-4 accent-[#E11D2E] cursor-pointer shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#111318]">{lever.label}</p>
                    <p className="text-xs text-[#525866] mt-0.5 leading-relaxed">
                      {lever.detail}
                    </p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      </aside>
    </div>
  );
};
