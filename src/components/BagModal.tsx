import { useState } from 'react';
import {
  Backpack,
  CheckCircle2,
  Compass,
  Cpu,
  FileText,
  Flashlight,
  KeyRound,
  Lock,
  Map as MapIcon,
  Navigation,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  CAMPUS_LOT_TRANSFORMS,
  CampusBuildingKey,
  getDoorIdsForBuilding,
} from '../campus/campusLayout';
import { EXTRA_CAMPUS_LOTS } from '../campusBuildings/campusBuildingLayout';
import {
  BagItemKind,
  CAMPUS_CAMPAIGN_STAGES,
  CAMPUS_KEY_PICKUPS,
  getActiveObjectiveHint,
} from '../game/codeEscapeEngine';
import type { ProgrammingLanguage } from '../game/codeEvaluator';
import { CAMPUS_PAPER_CLUES, getSectorStatuses } from '../game/paperClues';

interface BagModalProps {
  collectedBagItems: ReadonlySet<BagItemKind>;
  collectedClueIds?: ReadonlySet<string>;
  collectedKeyIds: ReadonlySet<string>;
  unlockedDoorIds: ReadonlySet<string>;
  solvedChallengeIds: ReadonlySet<string>;
  selectedLanguage?: ProgrammingLanguage;
  gateUnlocked: boolean;
  flashlightOn: boolean;
  playerPos: { x: number; z: number; yaw: number };
  onToggleFlashlight: () => void;
  onClose: () => void;
}

interface MapBuildingBox {
  key: CampusBuildingKey;
  label: string;
  stageNumber: number;
  floorTag: string;
  x: number;
  z: number;
  w: number;
  d: number;
}

const MAP_BUILDINGS: MapBuildingBox[] = (() => {
  const out: MapBuildingBox[] = [];
  for (const stage of CAMPUS_CAMPAIGN_STAGES) {
    if (stage.buildingKey === 'plaza') {
      out.push({
        key: 'plaza',
        label: stage.buildingLabel,
        stageNumber: stage.stageNumber,
        floorTag: stage.floorTag,
        x: CAMPUS_LOT_TRANSFORMS.plaza.x,
        z: CAMPUS_LOT_TRANSFORMS.plaza.z - 2.5,
        w: 36,
        d: 14,
      });
    } else if (stage.buildingKey === 'coe') {
      out.push({
        key: 'coe',
        label: stage.buildingLabel,
        stageNumber: stage.stageNumber,
        floorTag: stage.floorTag,
        x: CAMPUS_LOT_TRANSFORMS.coe.x,
        z: CAMPUS_LOT_TRANSFORMS.coe.z - 1.0,
        w: 25,
        d: 10,
      });
    } else if (stage.buildingKey === 'osas') {
      out.push({
        key: 'osas',
        label: stage.buildingLabel,
        stageNumber: stage.stageNumber,
        floorTag: stage.floorTag,
        x: CAMPUS_LOT_TRANSFORMS.osas.x + 0.85,
        z: CAMPUS_LOT_TRANSFORMS.osas.z,
        w: 9,
        d: 22,
      });
    } else if (stage.buildingKey === 'house') {
      out.push({
        key: 'house',
        label: stage.buildingLabel,
        stageNumber: stage.stageNumber,
        floorTag: stage.floorTag,
        x: CAMPUS_LOT_TRANSFORMS.house.x,
        z: CAMPUS_LOT_TRANSFORMS.house.z,
        w: 14,
        d: 14,
      });
    } else {
      const lot = EXTRA_CAMPUS_LOTS.find((l) => l.key === stage.buildingKey);
      if (lot) {
        const rotated = Math.abs(Math.sin(lot.rotY)) > 0.5;
        out.push({
          key: stage.buildingKey,
          label: stage.buildingLabel,
          stageNumber: stage.stageNumber,
          floorTag: stage.floorTag,
          x: lot.x,
          z: lot.z,
          w: rotated ? lot.depth : lot.width,
          d: rotated ? lot.width : lot.depth,
        });
      }
    }
  }
  return out;
})();

export function BagModal({
  collectedBagItems,
  collectedClueIds,
  collectedKeyIds,
  unlockedDoorIds,
  solvedChallengeIds,
  selectedLanguage = 'python',
  gateUnlocked,
  flashlightOn,
  playerPos,
  onToggleFlashlight,
  onClose,
}: BagModalProps) {
  const hasMap = collectedBagItems.has('map');
  const hasFlashlight = collectedBagItems.has('flashlight');
  const objective = getActiveObjectiveHint({
    collectedBagItems,
    collectedKeyIds,
    unlockedDoorIds,
    solvedChallengeIds,
    gateUnlocked,
  });

  const [mobileTab, setMobileTab] = useState<'gear' | 'map'>('gear');
  const [bagTab, setBagTab] = useState<'gear' | 'notes' | 'blueprint'>('gear');
  const [selectedMapKey, setSelectedMapKey] = useState<CampusBuildingKey>(
    objective.buildingKey && objective.buildingKey !== 'main-gate'
      ? objective.buildingKey
      : 'student-center'
  );

  const selectedStage = CAMPUS_CAMPAIGN_STAGES.find((s) => s.buildingKey === selectedMapKey);
  const collectedKeySpecs = CAMPUS_KEY_PICKUPS.filter((k) => collectedKeyIds.has(k.id));
  const collectedNotes = CAMPUS_PAPER_CLUES.filter((c) => collectedClueIds?.has(c.id));
  const sectorStatuses = getSectorStatuses(solvedChallengeIds);
  const totalFragments = sectorStatuses.reduce((acc, s) => acc + s.collectedCount, 0);
  const totalRequiredFragments = sectorStatuses.reduce((acc, s) => acc + s.requiredCount, 0);
  const clearedCount = CAMPUS_CAMPAIGN_STAGES.filter((s) =>
    s.challengeIds.every((id) => solvedChallengeIds.has(id))
  ).length;

  const headingDeg = (-playerPos.yaw * 180) / Math.PI;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-[#04060a]/96 pointer-events-auto"
      role="dialog"
      aria-label="Player Bag and Campus Map"
      data-testid="bag-modal"
    >
      <div className="w-full max-w-6xl h-[min(92vh,820px)] bg-[#0b0e14] border border-amber-500/25 rounded-lg shadow-2xl flex flex-col overflow-hidden">
        {/* Header Bar */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-4 sm:px-6 py-3 bg-[#10131c] border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-md bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
              <Backpack className="w-4 h-4 text-amber-300" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-base font-semibold tracking-wide text-[#f6f1e7] truncate">
                Peter&apos;s Field Bag
              </h2>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono-tabular text-[#9aa3b2]">
                <span>{clearedCount}/22 Cleared</span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300">{collectedKeySpecs.length} Keys</span>
                <span aria-hidden="true">·</span>
                <span className={hasFlashlight ? 'text-emerald-300' : 'text-[#6b7280]'}>
                  {hasFlashlight ? (flashlightOn ? 'Light ON' : 'Light OFF') : 'No Light'}
                </span>
                <span aria-hidden="true">·</span>
                <span className={hasMap ? 'text-cyan-300' : 'text-[#6b7280]'}>
                  {hasMap ? 'Map Ready' : 'No Map'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline text-[11px] font-mono-tabular text-[#7c8596] px-2 py-1 border border-white/10 rounded">
              [B] / [Esc] Close
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close bag"
              className="inline-flex items-center justify-center p-1.5 text-[#d4d8e0] hover:text-white bg-[#171c28] hover:bg-[#22293a] border border-white/14 rounded transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="lg:hidden shrink-0 grid grid-cols-2 border-b border-white/10 bg-[#0d111a]">
          <button
            type="button"
            onClick={() => setMobileTab('gear')}
            className={`py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
              mobileTab === 'gear'
                ? 'border-amber-400 text-amber-200 bg-[#141925]'
                : 'border-transparent text-[#8c95a6]'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Gear &amp; Keys ({collectedKeySpecs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('map')}
            className={`py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
              mobileTab === 'map'
                ? 'border-cyan-400 text-cyan-200 bg-[#141925]'
                : 'border-transparent text-[#8c95a6]'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Campus Map</span>
          </button>
        </div>

        {/* Main Split Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[380px_1fr] lg:overflow-hidden">
          {/* LEFT PANE: Active Objective, Equipped Gear, Keyring */}
          <div
            className={`${
              mobileTab === 'gear' ? 'flex' : 'hidden'
            } lg:flex flex-col min-h-0 overflow-y-auto p-4 sm:p-5 space-y-5 bg-[#0c1017] lg:border-r border-white/10`}
          >
            {/* Bag Section Tabs */}
            <div className="shrink-0 grid grid-cols-3 gap-1 bg-[#070a10] border border-white/10 rounded-md p-1">
              <button
                type="button"
                onClick={() => setBagTab('gear')}
                className={`py-1.5 text-[11px] font-semibold rounded transition-colors inline-flex items-center justify-center gap-1 ${
                  bagTab === 'gear'
                    ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                    : 'text-[#8c95a6] hover:text-white border border-transparent'
                }`}
              >
                <KeyRound className="w-3 h-3" aria-hidden="true" />
                <span>Gear</span>
              </button>
              <button
                type="button"
                data-bag-tab="notes"
                onClick={() => setBagTab('notes')}
                className={`py-1.5 text-[11px] font-semibold rounded transition-colors inline-flex items-center justify-center gap-1 ${
                  bagTab === 'notes'
                    ? 'bg-yellow-500/20 text-yellow-200 border border-yellow-400/40'
                    : 'text-[#8c95a6] hover:text-white border border-transparent'
                }`}
              >
                <FileText className="w-3 h-3" aria-hidden="true" />
                <span>Notes ({collectedNotes.length})</span>
              </button>
              <button
                type="button"
                data-bag-tab="blueprint"
                onClick={() => setBagTab('blueprint')}
                className={`py-1.5 text-[11px] font-semibold rounded transition-colors inline-flex items-center justify-center gap-1 ${
                  bagTab === 'blueprint'
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                    : 'text-[#8c95a6] hover:text-white border border-transparent'
                }`}
              >
                <Cpu className="w-3 h-3" aria-hidden="true" />
                <span>Gate ({totalFragments})</span>
              </button>
            </div>

            {bagTab === 'notes' && (
              <div className="space-y-2.5" data-testid="bag-notes-panel">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#8f98a8]">
                    Collected Field Notes
                  </h3>
                  <span className="text-[11px] font-mono-tabular text-yellow-300">
                    {collectedNotes.length} / {CAMPUS_PAPER_CLUES.length}
                  </span>
                </div>
                {collectedNotes.length === 0 ? (
                  <div className="rounded-md border border-dashed border-white/14 bg-[#090c12] p-3.5 text-xs text-[#8f98a8] leading-relaxed">
                    No paper clues collected yet. Check guard desks, wooden supply crates, campus benches, reception counters, and classroom desks.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {collectedNotes.map((note) => {
                      const langTip = note.languageTips?.[selectedLanguage];
                      return (
                        <div
                          key={note.id}
                          className={`rounded-md border p-3.5 space-y-1.5 text-xs ${
                            note.category === 'override'
                              ? 'bg-[#0b1524] border-cyan-500/40'
                              : note.category === 'lore'
                                ? 'bg-[#1a0d10] border-red-500/40'
                                : 'bg-[#16140c] border-yellow-500/35'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#f8f4ec]">{note.title}</span>
                            <span className="text-[10px] font-mono-tabular uppercase text-[#aeb7c6]">
                              {note.category}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#cbd5e1] leading-relaxed">{note.body}</p>
                          {langTip && (
                            <p className="text-[11px] font-mono-tabular text-cyan-200 bg-black/35 border border-cyan-500/20 rounded px-2.5 py-1.5">
                              {langTip}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {bagTab === 'blueprint' && (
              <div className="space-y-2.5" data-testid="bag-blueprint-panel">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#8f98a8]">
                    Gate Override Blueprint
                  </h3>
                  <span className="text-[11px] font-mono-tabular text-cyan-300">
                    {totalFragments} / {totalRequiredFragments}
                  </span>
                </div>
                <p className="text-[11px] text-[#9aa3b2] leading-relaxed">
                  Every cleared building terminal grants a blueprint fragment. Complete all 4 sectors to reveal the Main Gate override digits.
                </p>
                <div className="space-y-2">
                  {sectorStatuses.map((st) => (
                    <div
                      key={st.sector.id}
                      className={`rounded-md border p-3 text-xs space-y-1 ${
                        st.complete
                          ? 'bg-emerald-950/30 border-emerald-500/45'
                          : 'bg-[#090d14] border-white/12'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#f1f5f9]">{st.sector.label}</span>
                        <span className="text-[11px] font-mono-tabular text-cyan-300">
                          {st.collectedCount}/{st.requiredCount}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#8f98a8]">{st.sector.subtitle}</div>
                      <div className="text-[11px] font-mono-tabular">
                        {st.complete ? (
                          <span className="text-amber-300">
                            Relay Digit Unlocked: <strong>{st.sector.digit}</strong>
                          </span>
                        ) : (
                          <span className="text-[#64748b]">Relay Digit locked</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Active Objective */}
            {bagTab === 'gear' && (
            <>
            <div className="rounded-md bg-[#0f1724] border border-cyan-500/35 p-3.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular uppercase tracking-[0.16em] text-cyan-300">
                <Navigation className="w-3 h-3" aria-hidden="true" />
                <span>Next Clue</span>
              </div>
              <div className="text-sm font-semibold text-white leading-snug">
                {objective.title}
              </div>
              <p className="text-xs text-[#c2cad8] leading-relaxed">{objective.detail}</p>
            </div>

            {/* Equipment Slots */}
            <div className="space-y-2.5">
              <h3 className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#8f98a8]">
                Survival Gear
              </h3>

              <div className="space-y-2">
                {/* Flashlight Slot */}
                <div
                  className={`rounded-md border p-3.5 transition-colors ${
                    hasFlashlight
                      ? 'bg-[#14150f] border-amber-500/40'
                      : 'bg-[#090c12] border-dashed border-white/14'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded flex items-center justify-center shrink-0 border ${
                          hasFlashlight
                            ? flashlightOn
                              ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                              : 'bg-white/5 border-white/20 text-[#9ca3af]'
                            : 'bg-black/40 border-white/10 text-[#525b6c]'
                        }`}
                      >
                        <Flashlight className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#f3efe6]">
                          Tactical Flashlight
                        </div>
                        <p className="text-[11px] text-[#9aa3b2] leading-snug mt-0.5">
                          {hasFlashlight
                            ? flashlightOn
                              ? 'Beam active — illuminating dark corridors.'
                              : 'Switched off — press [F] to shine ahead.'
                            : 'Missing — check the dark east alley between ABE & Yellow Buildings.'}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-mono-tabular font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                        !hasFlashlight
                          ? 'text-[#6e7788] bg-white/5'
                          : flashlightOn
                            ? 'text-[#08090b] bg-amber-300'
                            : 'text-[#d1d5db] bg-white/10'
                      }`}
                    >
                      {hasFlashlight ? (flashlightOn ? 'ON' : 'OFF') : 'EMPTY'}
                    </span>
                  </div>
                  {hasFlashlight && (
                    <button
                      type="button"
                      onClick={onToggleFlashlight}
                      className="mt-3 w-full py-1.5 text-xs font-semibold text-[#08090b] bg-amber-300 hover:bg-amber-200 rounded transition-colors"
                    >
                      {flashlightOn ? 'Turn Off Flashlight [F]' : 'Turn On Flashlight [F]'}
                    </button>
                  )}
                </div>

                {/* Map Slot */}
                <div
                  className={`rounded-md border p-3.5 ${
                    hasMap
                      ? 'bg-[#0e1722] border-cyan-500/40'
                      : 'bg-[#090c12] border-dashed border-white/14'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div
                        className={`w-8 h-8 rounded flex items-center justify-center shrink-0 border ${
                          hasMap
                            ? 'bg-cyan-400/15 border-cyan-400/60 text-cyan-300'
                            : 'bg-black/40 border-white/10 text-[#525b6c]'
                        }`}
                      >
                        <MapIcon className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#f3efe6]">
                          DEBESMSCAT Campus Map
                        </div>
                        <p className="text-[11px] text-[#9aa3b2] leading-snug mt-0.5">
                          {hasMap
                            ? 'Live blueprint unlocked with GPS tracking dot.'
                            : 'Missing — explore north to the Central Plaza Roundabout.'}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-mono-tabular font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                        hasMap ? 'text-cyan-200 bg-cyan-500/20' : 'text-[#6e7788] bg-white/5'
                      }`}
                    >
                      {hasMap ? 'READY' : 'EMPTY'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Keyring List */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-[#8f98a8]">
                  Keyring Pouch
                </h3>
                <span className="text-[11px] font-mono-tabular text-amber-300">
                  {collectedKeySpecs.length} / {CAMPUS_KEY_PICKUPS.length}
                </span>
              </div>

              {collectedKeySpecs.length === 0 ? (
                <div className="rounded-md border border-dashed border-white/14 bg-[#090c12] p-3.5 text-xs text-[#8f98a8] leading-relaxed">
                  No keys collected yet. Find the Flashlight and Campus Map first, then track down the Student Center Key along the East Woods trail.
                </div>
              ) : (
                <div className="space-y-2">
                  {collectedKeySpecs.map((k) => {
                    const isMainGate = k.targetBuildingKey === 'main-gate';
                    const doorIds = isMainGate
                      ? []
                      : getDoorIdsForBuilding(k.targetBuildingKey as CampusBuildingKey);
                    const used = isMainGate
                      ? gateUnlocked
                      : doorIds.every((id) => unlockedDoorIds.has(id));
                    return (
                      <div
                        key={k.id}
                        className={`rounded-md border px-3 py-2.5 flex items-center justify-between gap-2.5 text-xs ${
                          isMainGate
                            ? 'bg-red-950/45 border-red-500/50 text-red-100'
                            : used
                              ? 'bg-emerald-950/25 border-emerald-500/35 text-emerald-100'
                              : 'bg-[#141720] border-amber-500/40 text-amber-100'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <KeyRound
                            className={`w-4 h-4 shrink-0 ${
                              isMainGate
                                ? 'text-red-400'
                                : used
                                  ? 'text-emerald-400'
                                  : 'text-amber-300'
                            }`}
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <div className="font-semibold leading-tight">{k.name}</div>
                            <div className="text-[11px] text-[#9aa3b2] mt-0.5">
                              Opens: {k.targetBuildingLabel}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[10px] font-mono-tabular font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                            isMainGate
                              ? 'bg-red-500/20 text-red-200'
                              : used
                                ? 'bg-emerald-500/20 text-emerald-200'
                                : 'bg-amber-500/20 text-amber-200'
                          }`}
                        >
                          {isMainGate ? 'MASTER' : used ? 'USED' : 'HELD'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            </>
            )}
          </div>

          {/* RIGHT PANE: Full-Height Interactive Blueprint Map */}
          <div
            className={`${
              mobileTab === 'map' ? 'flex' : 'hidden'
            } lg:flex flex-col min-h-0 p-4 sm:p-5 bg-[#05080f] gap-3 overflow-y-auto`}
          >
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-mono-tabular uppercase tracking-[0.14em] text-cyan-300">
                <Compass className="w-4 h-4" aria-hidden="true" />
                <span>DEBESMSCAT Campus Blueprint</span>
              </div>
              {hasMap && (
                <div className="flex items-center gap-2 text-[11px] font-mono-tabular text-[#94a3b8]">
                  <span>
                    X: <strong className="text-[#f1f5f9]">{playerPos.x.toFixed(0)}</strong>
                  </span>
                  <span>
                    Z: <strong className="text-[#f1f5f9]">{playerPos.z.toFixed(0)}</strong>
                  </span>
                </div>
              )}
            </div>

            {!hasMap ? (
              <div className="flex-1 min-h-[300px] rounded-lg border border-dashed border-cyan-500/25 bg-[#070c16] flex flex-col items-center justify-center p-6 text-center space-y-3">
                <div className="w-14 h-14 rounded-full bg-[#0d1524] border border-cyan-500/25 flex items-center justify-center">
                  <Lock className="w-6 h-6 text-cyan-300/70" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <div className="font-display text-base font-semibold text-[#e8eef7]">
                    Blueprint Not Found Yet
                  </div>
                  <p className="text-xs text-[#94a3b8] max-w-sm leading-relaxed">
                    {hasFlashlight
                      ? 'Cross the River Bridge and follow Entrance Avenue all the way north to the Central Plaza Roundabout to recover the DEBESMSCAT Campus Map.'
                      : 'Find the Tactical Flashlight first in the dark east alley beside Yellow Building (Z=135). The Campus Map waits deeper north at the Plaza Roundabout.'}
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="relative flex-1 min-h-[310px] rounded-lg border border-cyan-500/30 bg-[#040914] p-2 sm:p-3 flex items-center justify-center overflow-hidden">
                  <svg
                    viewBox="-96 -144 192 492"
                    className="w-full h-full max-h-[520px]"
                    role="img"
                    aria-label="Interactive top-down campus map"
                  >
                    <defs>
                      <pattern
                        id="bpGrid"
                        width="16"
                        height="16"
                        patternUnits="userSpaceOnUse"
                      >
                        <path
                          d="M 16 0 L 0 0 0 16"
                          fill="none"
                          stroke="#16324f"
                          strokeWidth="0.35"
                        />
                      </pattern>
                    </defs>

                    {/* Blueprint Grid Backdrop */}
                    <rect x="-96" y="-144" width="192" height="492" fill="url(#bpGrid)" />

                    {/* Page 1-3 Long Entrance Avenue, Curved Park Road, Inner Access Road & T-Driveway */}
                    <rect x="-4.4" y="34" width="8.8" height="302" fill="#182438" stroke="#2c3e5e" strokeWidth="0.4" />
                    <polyline
                      points="-2.5,316 -14,316 -23.5,315.5 -36,312.5 -46,305 -52,297.5"
                      fill="none"
                      stroke="#1f304c"
                      strokeWidth="4.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <rect x="-26.5" y="254" width="6" height="62" fill="#182438" stroke="#2c3e5e" strokeWidth="0.4" />
                    <rect x="-29" y="253.5" width="8.5" height="5" fill="#182438" />
                    <rect x="-27.5" y="226.5" width="23.5" height="5" fill="#182438" stroke="#2c3e5e" strokeWidth="0.4" />
                    <circle cx="-53" cy="296" r="12" fill="#0d1e16" stroke="#1f304c" strokeWidth="1.2" />
                    <text x="-53" y="297.2" textAnchor="middle" fontSize="3.1" fill="#6ee7b7">PARK</text>

                    {/* Page 1 Landmarks: Guard House/Tent, Fenced Tree Enclosures & Rice Field */}
                    <rect x="9.0" y="314.5" width="5.2" height="5.2" rx="0.8" fill="#111c2b" stroke="#475569" strokeWidth="0.6" />
                    <text x="11.6" y="318.0" textAnchor="middle" fontSize="2.5" fill="#94a3b8">GUARD</text>

                    <rect x="-18.5" y="294.0" width="12.0" height="16.0" rx="0.6" fill="#0d1b12" stroke="#334155" strokeDasharray="1.5 1" strokeWidth="0.5" />
                    <rect x="-18.5" y="276.0" width="12.0" height="14.0" rx="0.6" fill="#0d1b12" stroke="#334155" strokeDasharray="1.5 1" strokeWidth="0.5" />
                    <rect x="-18.5" y="248.0" width="12.0" height="26.0" rx="1" fill="#122114" stroke="#365314" strokeWidth="0.6" />
                    <text x="-12.5" y="262.0" textAnchor="middle" fontSize="3.0" fill="#84cc16">RICE FIELD</text>

                    {/* Page 2 Landmarks: West Garden, River, Bridge, Dam & Bank Wall */}
                    <rect x="-20.5" y="203.0" width="12.0" height="12.0" rx="1" fill="#102216" stroke="#15803d" strokeWidth="0.5" />
                    <text x="-14.5" y="210.0" textAnchor="middle" fontSize="2.9" fill="#4ade80">GARDEN</text>

                    <rect x="-92" y="189" width="184" height="10" fill="#0b2842" stroke="#1d4ed8" strokeWidth="0.45" />
                    <rect x="-6.4" y="188.5" width="12.8" height="11" rx="0.6" fill="#334155" stroke="#94a3b8" strokeWidth="0.6" />
                    <text x="0" y="195.2" textAnchor="middle" fontSize="3.1" fill="#e2e8f0">BRIDGE</text>

                    <rect x="11.5" y="189.2" width="6.2" height="9.6" rx="0.6" fill="#1e293b" stroke="#64748b" strokeWidth="0.6" />
                    <text x="14.6" y="195.0" textAnchor="middle" fontSize="2.5" fill="#cbd5e1">DAM</text>

                    <line x1="-18.5" y1="186" x2="-11.5" y2="186" stroke="#94a3b8" strokeWidth="1.2" />

                    {/* Page 3 Courtyard Landmarks, Benches & Paved East Woods Branch Road */}
                    <rect x="-11.2" y="109.6" width="2.0" height="1.8" fill="#451a03" stroke="#92400e" strokeWidth="0.4" />
                    <rect x="-11.2" y="80.0" width="2.2" height="1.0" fill="#451a03" stroke="#92400e" strokeWidth="0.4" />
                    <rect x="8.1" y="122.5" width="2.2" height="1.0" fill="#451a03" stroke="#92400e" strokeWidth="0.4" />
                    <rect x="4" y="88.5" width="41" height="5" fill="#182438" stroke="#2c3e5e" strokeWidth="0.4" />
                    <polyline points="44.5,91 44.5,82.6 52,82.6" fill="none" stroke="#78350f" strokeWidth="2.2" />
                    <text x="27" y="86.0" textAnchor="middle" fontSize="3.4" fill="#f59e0b" fillOpacity="0.85">
                      EAST WOODS RD
                    </text>

                    {/* Page 4 Roundabout, Oval Perimeter Loop & COE Apex Driveway */}
                    <circle cx="0" cy="34" r="14" fill="#09111f" stroke="#1f304c" strokeWidth="7.5" />
                    <circle cx="0" cy="34" r="6.5" fill="#162235" stroke="#2dd4bf" strokeOpacity="0.45" strokeWidth="0.6" />
                    <path
                      d="M -56 8 L -56 -94 Q -56 -114 -36 -114 L 36 -114 Q 56 -114 56 -94 L 56 8"
                      fill="none"
                      stroke="#182438"
                      strokeWidth="7"
                    />
                    <rect x="-8.5" y="-123.5" width="5" height="9.5" fill="#182438" />
                    <rect x="-52.5" y="-22" width="105" height="7" fill="#182438" />

                    {/* Page 4 Courtyard: 6 Plaza Stands, West Circular Pond (-16, 11), CIT Wavy Path */}
                    {[-10, -6, -2, 2, 6, 10].map((px) => (
                      <circle key={px} cx={px} cy={11.5} r="0.9" fill="#94a3b8" />
                    ))}
                    <circle cx="-16" cy="11" r="2.6" fill="#0c4a6e" stroke="#38bdf8" strokeWidth="0.5" />
                    <path
                      d="M 34.5 -24.5 Q 37.5 -28 40.5 -30.5 T 46.8 -36.8"
                      fill="none"
                      stroke="#64748b"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 34.5 -28.7 Q 37.5 -32.2 40.5 -34.7 T 46.8 -41.0"
                      fill="none"
                      stroke="#64748b"
                      strokeWidth="1.2"
                      strokeLinecap="round"
                    />

                    <rect x="-12" y="-63" width="24" height="20" rx="1.5" fill="#0e1a2b" stroke="#334155" strokeWidth="0.6" />
                    <text x="0" y="-52" textAnchor="middle" fontSize="3.4" fill="#64748b">B-COURT</text>

                    <ellipse cx="0" cy="-75" rx="17" ry="9" fill="#0d1d22" stroke="#334155" strokeDasharray="2 1.2" strokeWidth="0.7" />
                    <text x="0" y="-73.8" textAnchor="middle" fontSize="3.3" fill="#64748b">FIELD</text>

                    {/* Ambient / Open-Door Classrooms, NSTP & Gymnasium */}
                    {EXTRA_CAMPUS_LOTS.filter((l) => l.openDoor).map((lot) => {
                      const rot = Math.abs(Math.sin(lot.rotY)) > 0.5;
                      const w = rot ? lot.depth : lot.width;
                      const d = rot ? lot.width : lot.depth;
                      const shortLabel =
                        lot.key === 'gymnasium'
                          ? 'GYM'
                          : lot.key === 'nstp'
                            ? 'NSTP'
                            : lot.key === 'classroom-2f'
                              ? '2F CLS'
                              : 'CLASS';
                      return (
                        <g key={lot.key}>
                          <rect
                            x={lot.x - w * 0.5}
                            y={lot.z - d * 0.5}
                            width={w}
                            height={d}
                            rx="1.2"
                            fill="#0f1b2d"
                            stroke="#3b82f6"
                            strokeOpacity="0.45"
                            strokeWidth="0.7"
                          />
                          <text x={lot.x} y={lot.z + 1.4} textAnchor="middle" fontSize="3.0" fill="#93c5fd">
                            {shortLabel}
                          </text>
                        </g>
                      );
                    })}

                    {/* Zone Labels */}
                    <text x="0" y="-138" textAnchor="middle" fontSize="4.6" fill="#475569" letterSpacing="1">
                      NORTH RIDGE (EDUCATION)
                    </text>
                    <text x="-82" y="-36" textAnchor="middle" fontSize="3.8" fill="#475569" transform="rotate(-90 -82 -36)">
                      WEST WING
                    </text>
                    <text x="82" y="-36" textAnchor="middle" fontSize="3.8" fill="#475569" transform="rotate(90 82 -36)">
                      EAST WING
                    </text>
                    <text x="0" y="21" textAnchor="middle" fontSize="3.4" fill="#475569">
                      ROUNDABOUT
                    </text>

                    {/* Main Gate Barrier Line Z = 324 */}
                    <line
                      x1="-20"
                      y1="324"
                      x2="20"
                      y2="324"
                      stroke={gateUnlocked ? '#10b981' : '#ef4444'}
                      strokeWidth="3.5"
                    />
                    <text
                      x="0"
                      y="335"
                      textAnchor="middle"
                      fontSize="5.4"
                      fontWeight="bold"
                      fill={gateUnlocked ? '#6ee7b7' : '#fca5a5'}
                    >
                      MAIN GATE {gateUnlocked ? '(OPEN)' : '(LOCKED)'}
                    </text>

                    {/* Locked Campaign Buildings */}
                    {MAP_BUILDINGS.map((b) => {
                      const stage = CAMPUS_CAMPAIGN_STAGES.find((s) => s.buildingKey === b.key)!;
                      const cleared = stage.challengeIds.every((id) => solvedChallengeIds.has(id));
                      const isTarget = objective.buildingKey === b.key;
                      const isHouse = b.key === 'house';
                      const doorIds = getDoorIdsForBuilding(b.key);
                      const doorOpen = doorIds.every((id) => unlockedDoorIds.has(id));
                      const selected = selectedMapKey === b.key;

                      const fill = cleared
                        ? '#065f46'
                        : isHouse
                          ? '#450a0a'
                          : isTarget
                            ? '#0e7490'
                            : doorOpen
                              ? '#1e3a5f'
                              : '#141c2c';
                      const stroke = selected
                        ? '#fde047'
                        : cleared
                          ? '#34d399'
                          : isHouse
                            ? '#f87171'
                            : isTarget
                              ? '#22d3ee'
                              : '#475569';

                      return (
                        <g
                          key={b.key}
                          onClick={() => setSelectedMapKey(b.key)}
                          className="cursor-pointer"
                        >
                          <rect
                            x={b.x - b.w * 0.5}
                            y={b.z - b.d * 0.5}
                            width={b.w}
                            height={b.d}
                            rx="1.6"
                            fill={fill}
                            stroke={stroke}
                            strokeWidth={selected || isTarget || isHouse ? 1.8 : 0.9}
                          />
                          <text
                            x={b.x}
                            y={b.z + 2}
                            textAnchor="middle"
                            fontSize={isHouse ? '5.2' : '5.6'}
                            fill="#f8fafc"
                            fontWeight="bold"
                          >
                            {isHouse ? '3F' : b.stageNumber}
                          </text>
                        </g>
                      );
                    })}

                    {/* Uncollected Student Center Key Hint Marker (once Map is held) */}
                    {hasMap && !collectedKeyIds.has('key-student-center') && (
                      <g transform="translate(29.5, 86.5)">
                        <circle r="3.4" fill="#f59e0b" fillOpacity="0.28" />
                        <circle r="1.4" fill="#fde047" />
                      </g>
                    )}

                    {/* Live Peter Marker + Flashlight Cone */}
                    <g transform={`translate(${playerPos.x}, ${playerPos.z})`}>
                      {hasFlashlight && flashlightOn && (
                        <g transform={`rotate(${headingDeg})`}>
                          <polygon
                            points="0,0 -9,-22 9,-22"
                            fill="#fde047"
                            fillOpacity="0.18"
                          />
                        </g>
                      )}
                      <circle r="4.6" fill="#facc15" fillOpacity="0.25" />
                      <circle r="2.4" fill="#fde047" stroke="#08090b" strokeWidth="0.7" />
                      <line
                        x1="0"
                        y1="0"
                        x2={-Math.sin(playerPos.yaw) * 6.5}
                        y2={-Math.cos(playerPos.yaw) * 6.5}
                        stroke="#fde047"
                        strokeWidth="1.3"
                      />
                    </g>
                  </svg>
                </div>

                {/* Selected Building Detail Card */}
                {selectedStage && (
                  <div className="shrink-0 rounded-md bg-[#0e1420] border border-white/12 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[#f3efe6]">
                          Stage {selectedStage.stageNumber}: {selectedStage.buildingLabel}
                        </span>
                        <span className="text-[10px] font-mono-tabular text-[#9ca3af] px-1.5 py-0.5 bg-white/5 rounded">
                          {selectedStage.floorTag}
                        </span>
                        {selectedStage.buildingKey === 'house' && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono-tabular text-red-300">
                            <ShieldAlert className="w-3 h-3" aria-hidden="true" />
                            Final Boss
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#94a3b8] mt-0.5">
                        {selectedStage.hintToReach}
                      </p>
                    </div>
                    <span className="font-mono-tabular text-[11px] shrink-0">
                      {selectedStage.challengeIds.every((id) => solvedChallengeIds.has(id)) ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          Cleared
                        </span>
                      ) : (
                        <span className="text-amber-300">{selectedStage.keyName}</span>
                      )}
                    </span>
                  </div>
                )}

                {/* Compact Legend */}
                <div className="shrink-0 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-mono-tabular text-[#94a3b8]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 bg-[#0e7490] border border-[#22d3ee] inline-block" />
                    Current Target
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 bg-[#065f46] border border-[#34d399] inline-block" />
                    Cleared
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 bg-[#450a0a] border border-[#f87171] inline-block" />
                    3F House (Boss)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 bg-[#141c2c] border border-[#475569] inline-block" />
                    Locked
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#fde047] inline-block" />
                    Peter
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
