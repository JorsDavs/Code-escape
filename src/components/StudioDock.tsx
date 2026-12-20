import { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  EyeOff,
  Home,
  Layers,
  Sparkles,
  Sun,
} from 'lucide-react';
import { LightingPresetId } from '../character/dna';
import { CAMPUS_CAMERA_VIEWS } from '../campus/campusLayout';
import { COE_CAMERA_VIEWS } from '../coe/coeLayout';
import { FloorFilterId, ROOM_VIEWS } from '../house/layout';
import { OSAS_CAMERA_VIEWS } from '../osas/osasLayout';
import { PLAZA_CAMERA_VIEWS } from '../plaza/plazaLayout';
import type { AnyCameraId, BuildingMode } from './HorrorViewport';

type DockTab = 'rooms' | 'lighting' | 'export';

interface StudioDockProps {
  buildingMode: BuildingMode;
  lighting: LightingPresetId;
  flicker: boolean;
  floorFilter: FloorFilterId;
  roofCutaway: boolean;
  cameraPreset: AnyCameraId;
  collapsed: boolean;
  isExporting: boolean;
  onToggleCollapse: () => void;
  onSelectLighting: (lighting: LightingPresetId) => void;
  onToggleFlicker: () => void;
  onSelectFloor: (floor: FloorFilterId) => void;
  onToggleRoofCutaway: () => void;
  onSelectCamera: (cam: AnyCameraId) => void;
  onExportGLB: () => void;
  onExportOBJ: () => void;
  onCapturePNG: () => void;
}

const LIGHTINGS: { id: LightingPresetId; label: string }[] = [
  { id: 'daylight', label: 'Campus Day' },
  { id: 'morgue', label: 'Morgue Cold' },
  { id: 'ritual', label: 'Blood Ritual' },
  { id: 'flashlight', label: 'Dim Night' },
];

const FLOORS: { id: FloorFilterId; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: '2', label: '3F' },
  { id: '1', label: '2F' },
  { id: '0', label: '1F' },
];

export function StudioDock({
  buildingMode,
  lighting,
  flicker,
  floorFilter,
  roofCutaway,
  cameraPreset,
  collapsed,
  isExporting,
  onToggleCollapse,
  onSelectLighting,
  onToggleFlicker,
  onSelectFloor,
  onToggleRoofCutaway,
  onSelectCamera,
  onExportGLB,
  onExportOBJ,
  onCapturePNG,
}: StudioDockProps) {
  const [activeTab, setActiveTab] = useState<DockTab>('rooms');

  const visibleRooms =
    buildingMode === 'campus'
      ? CAMPUS_CAMERA_VIEWS
      : buildingMode === 'plaza'
        ? PLAZA_CAMERA_VIEWS
        : buildingMode === 'coe'
          ? COE_CAMERA_VIEWS
          : buildingMode === 'osas'
            ? OSAS_CAMERA_VIEWS
            : ROOM_VIEWS.filter(
              (r) =>
                r.id === 'overview' ||
                r.id === 'exterior' ||
                floorFilter === 'all' ||
                r.floor === floorFilter
            );

  const visibleFloors =
    buildingMode === 'plaza' ? FLOORS.filter((f) => f.id !== '2') : FLOORS;

  return (
    <div
      className="fixed bottom-2.5 sm:bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center w-[min(880px,96vw)] pointer-events-none"
      aria-label="House Inspector Controls"
    >
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        className="pointer-events-auto mb-1 inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-medium text-[#d4d1ca] bg-[#111318] border border-white/12 rounded-md hover:text-white hover:border-white/25 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#dc2626]"
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Show Controls</span>
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Hide Controls</span>
          </>
        )}
      </button>

      <div
        className={`pointer-events-auto w-full bg-[#0e1015]/95 border border-white/12 rounded-lg shadow-2xl transition-all duration-200 ${
          collapsed
            ? 'opacity-0 translate-y-6 pointer-events-none h-0 overflow-hidden border-0'
            : 'opacity-100 translate-y-0 p-2 sm:p-3.5'
        }`}
      >
        <div className="flex items-center justify-between gap-1.5 pb-1.5 sm:pb-2 mb-1.5 sm:mb-2 border-b border-white/10">
          <div className="flex items-center gap-0.5 sm:gap-1 min-w-0" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'rooms'}
              onClick={() => setActiveTab('rooms')}
              className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-1 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[28px] sm:min-h-[32px] ${
                activeTab === 'rooms'
                  ? 'bg-[#991b1b] text-white'
                  : 'text-[#a8a49c] hover:text-white hover:bg-white/6'
              }`}
            >
              <Home className="w-3.5 h-3.5 hidden sm:inline" aria-hidden="true" />
              <span>Rooms</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'lighting'}
              onClick={() => setActiveTab('lighting')}
              className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-1 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[28px] sm:min-h-[32px] ${
                activeTab === 'lighting'
                  ? 'bg-[#991b1b] text-white'
                  : 'text-[#a8a49c] hover:text-white hover:bg-white/6'
              }`}
            >
              <Sun className="w-3.5 h-3.5 hidden sm:inline" aria-hidden="true" />
              <span>Lighting</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'export'}
              onClick={() => setActiveTab('export')}
              className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-1 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[28px] sm:min-h-[32px] ${
                activeTab === 'export'
                  ? 'bg-[#991b1b] text-white'
                  : 'text-[#a8a49c] hover:text-white hover:bg-white/6'
              }`}
            >
              <Download className="w-3.5 h-3.5 hidden sm:inline" aria-hidden="true" />
              <span>Export</span>
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {(buildingMode === 'house' || buildingMode === 'plaza') && (
              <div className="flex items-center gap-0.5 bg-[#14171e] border border-white/10 rounded-md p-0.5">
                <Layers className="w-3 h-3 text-[#8e8b82] ml-1.5 hidden sm:inline" aria-hidden="true" />
                {visibleFloors.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onSelectFloor(f.id)}
                    aria-pressed={floorFilter === f.id}
                    className={`px-1.5 sm:px-2 py-0.5 sm:py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap ${
                      floorFilter === f.id
                        ? 'bg-[#e6e4e0] text-[#08090b]'
                        : 'text-[#a8a49c] hover:text-white'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={onToggleRoofCutaway}
              aria-pressed={roofCutaway}
              aria-label="Toggle Roof Cutaway"
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] sm:text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 min-h-[28px] sm:min-h-[32px] ${
                roofCutaway
                  ? 'bg-[#e6e4e0] text-[#08090b] border-[#e6e4e0]'
                  : 'bg-[#14171e] text-[#b8b4ac] border-white/12 hover:text-white hover:border-white/25'
              }`}
            >
              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Cutaway</span>
            </button>
          </div>
        </div>

        {activeTab === 'rooms' && (
          <div className="flex overflow-x-auto sm:flex-wrap gap-1.5 pb-0.5 max-h-[144px] sm:overflow-y-auto">
            {visibleRooms.map((room) => (
              <button
                key={room.id}
                type="button"
                onClick={() => onSelectCamera(room.id)}
                aria-pressed={cameraPreset === room.id}
                className={`px-2.5 sm:px-3 py-1 sm:py-1 text-[11px] sm:text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 min-h-[28px] sm:min-h-[30px] ${
                  cameraPreset === room.id
                    ? 'bg-[#e6e4e0] text-[#08090b] border-[#e6e4e0]'
                    : 'bg-[#14171e] text-[#b8b4ac] border-white/10 hover:border-white/25 hover:text-white'
                }`}
              >
                {room.label}
              </button>
            ))}
          </div>
        )}

        {activeTab === 'lighting' && (
          <div className="flex flex-wrap items-center gap-2">
            {LIGHTINGS.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => onSelectLighting(l.id)}
                aria-pressed={lighting === l.id}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                  lighting === l.id
                    ? 'bg-[#991b1b] text-white border-[#dc2626]'
                    : 'bg-[#14171e] text-[#b8b4ac] border-white/10 hover:border-white/25 hover:text-white'
                }`}
              >
                {l.label}
              </button>
            ))}
            <button
              type="button"
              onClick={onToggleFlicker}
              aria-pressed={flicker}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                flicker
                  ? 'bg-amber-900/50 text-amber-200 border-amber-500/60'
                  : 'bg-[#14171e] text-[#b8b4ac] border-white/10 hover:border-white/25 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Flicker</span>
            </button>
          </div>
        )}

        {activeTab === 'export' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportGLB}
              disabled={isExporting}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#991b1b] hover:bg-[#b91c1c] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[34px]"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isExporting ? 'Packing GLB...' : 'Download .GLB'}</span>
            </button>
            <button
              type="button"
              onClick={onExportOBJ}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#e6e4e0] bg-[#14171e] hover:bg-white/10 border border-white/14 rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[34px]"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Download .OBJ</span>
            </button>
            <button
              type="button"
              onClick={onCapturePNG}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-[#e6e4e0] bg-[#14171e] hover:bg-white/10 border border-white/14 rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[34px]"
            >
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Snapshot .PNG</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
