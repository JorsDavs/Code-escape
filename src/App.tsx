import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Film,
  Footprints,
  GraduationCap,
  Home,
  Landmark,
  Map as MapIcon,
} from 'lucide-react';
import { getDoorIdsForBuilding, CampusLockState } from './campus/campusLayout';
import { LightingPresetId } from './character/dna';
import { BagModal } from './components/BagModal';
import { CoopLobbyModal } from './components/CoopLobbyModal';
import { GateOverrideModal } from './components/GateOverrideModal';
import {
  AnyCameraId,
  BuildingMode,
  HorrorViewport,
  HorrorViewportHandle,
  TouchWalkInput,
  ViewportMode,
} from './components/HorrorViewport';
import { JumpscareOverlay } from './components/JumpscareOverlay';
import { MainMenuOverlay } from './components/MainMenuOverlay';
import { QuizTerminalModal } from './components/QuizTerminalModal';
import { RotateLandscapeOverlay } from './components/RotateLandscapeOverlay';
import { StoryIntroViewport } from './components/StoryIntroViewport';
import { StudioDock } from './components/StudioDock';
import { TouchControls } from './components/TouchControls';
import { WalkHud } from './components/WalkHud';
import { horrorAudio } from './audio/horrorAudio';
import { coopClient } from './network/coopClient';
import type {
  CoopMonsterSnapshot,
  CoopRoomSnapshot,
  CourseDirectoryEntry,
  CourseId,
} from './network/coopProtocol';
import { getCourseDefinition } from './network/courseServerRules';
import {
  BagItemKind,
  CAMPUS_CAMPAIGN_STAGES,
  CAMPUS_CODE_CHALLENGES,
  CampusChallengeSpec,
  CampusInteractPrompt,
} from './game/codeEscapeEngine';
import { ProgrammingLanguage } from './game/codeEvaluator';
import {
  isCurrentlyFullscreen,
  isTouchDeviceViewport,
  requestFullscreenAndLandscape,
  shouldPromptRotateLandscape,
  toggleFullscreenAndLandscape,
} from './game/mobileViewport';
import {
  BestRecordsByDifficulty,
  CampusCheckpointSave,
  CODEESCAPE_BEST_KEY,
  CODEESCAPE_SAVE_KEY,
  computeEscapeReportCard,
  DIFFICULTY_PRESETS,
  DifficultyId,
  EscapeReportCard,
  mergeBestRecord,
  parseCampaignSave,
  RunStats,
  serializeCampaignSave,
} from './game/survivalRules';
import {
  checkEscapeCode,
  createEscapePuzzle,
  FloorFilterId,
  FloorIndex,
  InteractableSpec,
  ROOM_VIEWS,
} from './house/layout';

type AppScreen = 'title' | 'playing' | 'inspector';

function readPlayerPosFromDataset(): { x: number; z: number; yaw: number } {
  if (typeof document === 'undefined') return { x: 0, z: 318, yaw: 0 };
  const raw = document.body.dataset.playerPos;
  if (!raw) return { x: 0, z: 318, yaw: 0 };
  const [x, z, yaw] = raw.split(',').map((v) => Number(v));
  if (Number.isFinite(x) && Number.isFinite(z) && Number.isFinite(yaw)) {
    return { x, z, yaw };
  }
  return { x: 0, z: 318, yaw: 0 };
}

export default function App() {
  const viewportRef = useRef<HorrorViewportHandle | null>(null);

  const initialAutoWalk = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const initialBuilding = useMemo<BuildingMode>(() => {
    if (typeof window === 'undefined') return 'campus';
    const param = new URLSearchParams(window.location.search).get('building');
    if (param === 'house') return 'house';
    if (param === 'osas') return 'osas';
    if (param === 'coe') return 'coe';
    if (param === 'plaza') return 'plaza';
    return 'campus';
  }, []);

  const [appScreen, setAppScreen] = useState<AppScreen>(initialAutoWalk ? 'playing' : 'title');
  const [selectedCourse, setSelectedCourse] = useState<CourseId>('comsci');
  const [selectedLanguage, setSelectedLanguage] = useState<ProgrammingLanguage>('python');
  const [buildingMode, setBuildingMode] = useState<BuildingMode>(initialBuilding);
  const [mode, setMode] = useState<ViewportMode>(initialAutoWalk ? 'walk' : 'inspector');
  const [lighting, setLighting] = useState<LightingPresetId>('morgue');
  const [flicker, setFlicker] = useState<boolean>(true);
  const [floorFilter, setFloorFilter] = useState<FloorFilterId>('all');
  const [roofCutaway, setRoofCutaway] = useState<boolean>(
    initialBuilding === 'house' && !initialAutoWalk
  );
  const [flashlightOn, setFlashlightOn] = useState<boolean>(true);
  const [cameraPreset, setCameraPreset] = useState<AnyCameraId>(
    initialBuilding === 'campus'
      ? initialAutoWalk
        ? 'campus-overview'
        : 'campus-gate'
      : initialBuilding === 'plaza'
        ? 'plaza-front'
        : initialBuilding === 'coe'
          ? 'coe-front'
          : initialBuilding === 'osas'
            ? 'osas-front'
            : 'overview'
  );
  const [cameraRequestNonce, setCameraRequestNonce] = useState<number>(0);
  const [collapsed, setCollapsed] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [stats, setStats] = useState<{ triangles: number }>({ triangles: 0 });
  const [storyIntroOpen, setStoryIntroOpen] = useState<boolean>(false);

  // CodeEscape Campus Campaign State
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyId>('normal');
  const [livesRemaining, setLivesRemaining] = useState<number>(DIFFICULTY_PRESETS.normal.maxLives);
  const [stamina, setStamina] = useState<number>(100);
  const [staminaExhausted, setStaminaExhausted] = useState<boolean>(false);
  const [battery, setBattery] = useState<number>(100);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [localDowned, setLocalDowned] = useState<boolean>(false);
  const [reviveTeammatePrompt, setReviveTeammatePrompt] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [runStats, setRunStats] = useState<RunStats>({
    totalSubmits: 0,
    correctSubmits: 0,
    hintsUsed: 0,
    timesCaught: 0,
  });
  const [reportCard, setReportCard] = useState<EscapeReportCard | null>(null);
  const [savedCheckpoint, setSavedCheckpoint] = useState<CampusCheckpointSave | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      return parseCampaignSave(window.localStorage.getItem(CODEESCAPE_SAVE_KEY));
    } catch {
      return null;
    }
  });
  const [bestRecords, setBestRecords] = useState<BestRecordsByDifficulty>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const raw = window.localStorage.getItem(CODEESCAPE_BEST_KEY);
      return raw ? (JSON.parse(raw) as BestRecordsByDifficulty) : {};
    } catch {
      return {};
    }
  });
  const touchInputRef = useRef<TouchWalkInput>({ moveX: 0, moveY: 0, sprint: false });
  const [viewportMeta, setViewportMeta] = useState(() => {
    if (typeof window === 'undefined') {
      return { innerWidth: 1440, innerHeight: 900, isTouchEnv: false };
    }
    return {
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      isTouchEnv: isTouchDeviceViewport({
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        coarsePointer: Boolean(window.matchMedia?.('(pointer: coarse)').matches),
        maxTouchPoints: navigator.maxTouchPoints ?? 0,
      }),
    };
  });
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => isCurrentlyFullscreen());
  const [forcedLandscape, setForcedLandscape] = useState<boolean>(false);
  const [rotatePromptDismissed, setRotatePromptDismissed] = useState<boolean>(false);

  const [collectedBagItems, setCollectedBagItems] = useState<Set<BagItemKind>>(() => new Set());
  const [collectedClueIds, setCollectedClueIds] = useState<Set<string>>(() => new Set());
  const [collectedKeyIds, setCollectedKeyIds] = useState<Set<string>>(() => new Set());
  const [unlockedDoorIds, setUnlockedDoorIds] = useState<Set<string>>(() => new Set());
  const [solvedChallengeIds, setSolvedChallengeIds] = useState<Set<string>>(() => new Set());
  const [collectedBatteryIds, setCollectedBatteryIds] = useState<Set<string>>(() => new Set());
  const [flippedBreakerIds, setFlippedBreakerIds] = useState<Set<string>>(() => new Set());
  const [gateUnlocked, setGateUnlocked] = useState<boolean>(false);
  const [bagOpen, setBagOpen] = useState<boolean>(false);
  const [gateOverrideOpen, setGateOverrideOpen] = useState<boolean>(false);
  const [jumpscareActive, setJumpscareActive] = useState<boolean>(false);
  const [audioMuted, setAudioMuted] = useState<boolean>(false);
  const [monsterThreat, setMonsterThreat] = useState<number>(0);
  const [monsterChasing, setMonsterChasing] = useState<boolean>(false);
  const [pauseOpen, setPauseOpen] = useState<boolean>(false);
  const [activeTerminal, setActiveTerminal] = useState<CampusChallengeSpec | null>(null);
  const [codeDrafts, setCodeDrafts] = useState<Record<string, string>>({});
  const [nearbyCampusPrompt, setNearbyCampusPrompt] = useState<CampusInteractPrompt | null>(null);
  const [bagPlayerPos, setBagPlayerPos] = useState<{ x: number; z: number; yaw: number }>({
    x: 0,
    z: 318,
    yaw: 0,
  });

  // Multi-Team Course Server & Co-op State
  const [coopLobbyOpen, setCoopLobbyOpen] = useState<boolean>(false);
  const [coopRoom, setCoopRoom] = useState<CoopRoomSnapshot | null>(null);
  const [coopPlayerId, setCoopPlayerId] = useState<string | null>(null);
  const [coopError, setCoopError] = useState<string | null>(null);
  const [coopBusy, setCoopBusy] = useState<boolean>(false);
  const [courseDirectory, setCourseDirectory] = useState<CourseDirectoryEntry[]>([]);
  const [remoteMonster, setRemoteMonster] = useState<CoopMonsterSnapshot | null>(null);
  const jumpscareTimerRef = useRef<number | null>(null);

  // Standalone 3F House Inspector Walk State
  const [puzzleSeed, setPuzzleSeed] = useState<number>(7331);
  const puzzle = useMemo(() => createEscapePuzzle(puzzleSeed), [puzzleSeed]);
  const [openedIds, setOpenedIds] = useState<string[]>([]);
  const [discoveredClues, setDiscoveredClues] = useState<number[]>([]);
  const [activeNote, setActiveNote] = useState<string | null>(null);
  const [currentRoom, setCurrentRoom] = useState<string>(
    initialBuilding === 'campus'
      ? 'Main Entrance Avenue'
      : initialBuilding === 'plaza'
        ? 'Spacious Campus Front Lawn'
        : initialBuilding === 'coe'
          ? 'COE Campus Lawn'
          : initialBuilding === 'osas'
            ? 'OSAS Lawn & Stepping Path'
            : '3F Bedroom'
  );
  const [activeFloor, setActiveFloor] = useState<FloorIndex>(initialBuilding === 'house' ? 2 : 0);
  const [nearbyInteractable, setNearbyInteractable] = useState<InteractableSpec | null>(null);
  const [activeHidingSpot, setActiveHidingSpot] = useState<InteractableSpec | null>(null);
  const [walkedInSpot, setWalkedInSpot] = useState<InteractableSpec | null>(null);
  const [keypadOpen, setKeypadOpen] = useState<boolean>(false);
  const [exitUnlocked, setExitUnlocked] = useState<boolean>(false);
  const [escaped, setEscaped] = useState<boolean>(false);
  const [elapsedSec, setElapsedSec] = useState<number>(0);

  const campusLockState = useMemo<CampusLockState>(
    () => ({
      gateUnlocked,
      unlockedDoors: unlockedDoorIds,
    }),
    [gateUnlocked, unlockedDoorIds]
  );

  const clearedBuildingsCount = useMemo(
    () =>
      CAMPUS_CAMPAIGN_STAGES.filter((s) =>
        s.challengeIds.every((id) => solvedChallengeIds.has(id))
      ).length,
    [solvedChallengeIds]
  );

  const isPortrait = viewportMeta.innerHeight > viewportMeta.innerWidth;
  const rotatedLandscape = forcedLandscape && isPortrait;
  const modalOpen = Boolean(bagOpen || activeTerminal || keypadOpen || gateOverrideOpen || coopLobbyOpen || jumpscareActive);
  const showRotateOverlay =
    appScreen === 'playing' &&
    mode === 'walk' &&
    !escaped &&
    !gameOver &&
    !pauseOpen &&
    !modalOpen &&
    !storyIntroOpen &&
    !forcedLandscape &&
    shouldPromptRotateLandscape({
      isTouchDevice: viewportMeta.isTouchEnv,
      innerWidth: viewportMeta.innerWidth,
      innerHeight: viewportMeta.innerHeight,
      dismissed: rotatePromptDismissed,
    });
  const effectiveFlashlightOn =
    buildingMode === 'campus' ? collectedBagItems.has('flashlight') && flashlightOn : flashlightOn;
  const inputFrozen =
    appScreen !== 'playing' || modalOpen || pauseOpen || escaped || gameOver || storyIntroOpen || showRotateOverlay;
  const coopActive = Boolean(coopRoom && coopRoom.started);
  const coopIsHost = Boolean(coopRoom && coopPlayerId && coopRoom.hostId === coopPlayerId);

  useEffect(() => {
    const syncViewport = () => {
      if (typeof window === 'undefined') return;
      setViewportMeta({
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
        isTouchEnv: isTouchDeviceViewport({
          innerWidth: window.innerWidth,
          innerHeight: window.innerHeight,
          coarsePointer: Boolean(window.matchMedia?.('(pointer: coarse)').matches),
          maxTouchPoints: navigator.maxTouchPoints ?? 0,
        }),
      });
    };
    const syncFullscreen = () => {
      setIsFullscreen(isCurrentlyFullscreen());
    };
    syncViewport();
    syncFullscreen();
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
    };
  }, []);

  useEffect(() => {
    const effectiveHiding = Boolean(activeHidingSpot || walkedInSpot);
    const datasetState =
      escaped || gameOver
        ? 'gameover'
        : appScreen === 'title'
          ? 'title'
          : appScreen === 'inspector'
            ? 'inspector'
            : pauseOpen
              ? 'paused'
              : 'playing';

    document.body.dataset.state = datasetState;
    document.body.dataset.course = selectedCourse;
    document.body.dataset.language = selectedLanguage;
    document.body.dataset.difficulty = selectedDifficulty;
    document.body.dataset.lives = String(livesRemaining);
    document.body.dataset.gameOver = String(gameOver);
    document.body.dataset.clearedBuildings = String(clearedBuildingsCount);
    document.body.dataset.bagKeys = String(collectedKeyIds.size);
    document.body.dataset.collectedClues = String(collectedClueIds.size);
    document.body.dataset.gateUnlocked = String(gateUnlocked);
    document.body.dataset.hasMap = String(collectedBagItems.has('map'));
    document.body.dataset.hasFlashlight = String(collectedBagItems.has('flashlight'));
    document.body.dataset.coopRoom = coopRoom?.code ?? '';

    document.body.dataset.building = buildingMode;
    document.body.dataset.mode = mode;
    document.body.dataset.lighting = lighting;
    document.body.dataset.camera = cameraPreset;
    document.body.dataset.floor = floorFilter;
    document.body.dataset.activeFloor = String(activeFloor);
    document.body.dataset.hiding = String(effectiveHiding);
    document.body.dataset.walkedIn = String(Boolean(walkedInSpot));
    document.body.dataset.walkedInId = walkedInSpot?.id ?? '';
    document.body.dataset.hudCollapsed = String(collapsed);
    document.body.dataset.tris = String(stats.triangles);
    document.body.dataset.escaped = String(escaped);
  }, [
    appScreen,
    selectedCourse,
    selectedLanguage,
    selectedDifficulty,
    livesRemaining,
    gameOver,
    clearedBuildingsCount,
    collectedKeyIds,
    collectedClueIds,
    gateUnlocked,
    collectedBagItems,
    coopRoom,
    pauseOpen,
    buildingMode,
    mode,
    lighting,
    cameraPreset,
    floorFilter,
    activeFloor,
    activeHidingSpot,
    walkedInSpot,
    collapsed,
    stats.triangles,
    escaped,
  ]);

  const lastTeamKeyRef = useRef<string>('');
  const applyCoopSnapshot = useCallback((room: CoopRoomSnapshot) => {
    const teamKey = `${room.code}:${room.teamId ?? ''}`;
    const switchedTeam = lastTeamKeyRef.current !== teamKey;
    lastTeamKeyRef.current = teamKey;

    setCoopRoom(room);
    if (room.mode === 'course' && room.course) {
      setSelectedCourse(room.course);
    } else {
      setSelectedLanguage(room.language);
    }

    if (switchedTeam) {
      setCollectedBagItems(new Set(room.collectedBagItems));
      setCollectedClueIds(new Set(room.collectedClueIds));
      setCollectedKeyIds(new Set(room.collectedKeyIds));
      setUnlockedDoorIds(new Set(room.unlockedDoorIds));
      setSolvedChallengeIds(new Set(room.solvedChallengeIds));
      setCollectedBatteryIds(new Set(room.collectedBatteryIds ?? []));
      setFlippedBreakerIds(new Set(room.flippedBreakerIds ?? []));
      setGateUnlocked(Boolean(room.gateUnlocked));
      setEscaped(Boolean(room.escaped));
    } else {
      setCollectedBagItems((prev) => {
        const next = new Set(prev);
        room.collectedBagItems.forEach((k) => next.add(k));
        return next.size === prev.size ? prev : next;
      });
      setCollectedClueIds((prev) => {
        const next = new Set(prev);
        room.collectedClueIds.forEach((id) => next.add(id));
        return next.size === prev.size ? prev : next;
      });
      setCollectedKeyIds((prev) => {
        const next = new Set(prev);
        room.collectedKeyIds.forEach((id) => next.add(id));
        return next.size === prev.size ? prev : next;
      });
      setUnlockedDoorIds((prev) => {
        const next = new Set(prev);
        room.unlockedDoorIds.forEach((id) => next.add(id));
        return next.size === prev.size ? prev : next;
      });
      setSolvedChallengeIds((prev) => {
        const next = new Set(prev);
        room.solvedChallengeIds.forEach((id) => next.add(id));
        return next.size === prev.size ? prev : next;
      });
      if (Array.isArray(room.collectedBatteryIds)) {
        setCollectedBatteryIds((prev) => {
          const next = new Set(prev);
          room.collectedBatteryIds.forEach((id) => next.add(id));
          return next.size === prev.size ? prev : next;
        });
      }
      if (Array.isArray(room.flippedBreakerIds)) {
        setFlippedBreakerIds((prev) => {
          const next = new Set(prev);
          room.flippedBreakerIds.forEach((id) => next.add(id));
          return next.size === prev.size ? prev : next;
        });
      }
      if (room.gateUnlocked) setGateUnlocked(true);
      if (room.escaped) setEscaped(true);
    }
    if (room.monster) setRemoteMonster(room.monster);
  }, []);

  useEffect(() => {
    coopClient.setHandlers({
      onCourseDirectory: (courses) => {
        setCourseDirectory(courses);
      },
      onJoined: (pid, room) => {
        setCoopPlayerId(pid);
        setCoopError(null);
        setCoopBusy(false);
        applyCoopSnapshot(room);
      },
      onRoomUpdated: (room) => {
        applyCoopSnapshot(room);
      },
      onGameStarted: (room) => {
        applyCoopSnapshot(room);
        horrorAudio.unlock();
        setCoopLobbyOpen(false);
        setGameOver(false);
        setLocalDowned(false);
        setLivesRemaining(DIFFICULTY_PRESETS[selectedDifficulty].maxLives);
        viewportRef.current?.resetSurvivalMeters();
        setBuildingMode('campus');
        setFloorFilter('all');
        setRoofCutaway(false);
        setMode('walk');
        setAppScreen('playing');
        setActiveNote(
          room.mode === 'course' && room.course
            ? `${getCourseDefinition(room.course).shortLabel} Open Server · ${room.teamName ?? 'Team'}! Race rival teams to collect keys, solve terminals, and open the Main Gate.`
            : `Squad deployed (Room ${room.code})! Stick together or split up—keys, breakers, clues, and terminals sync for everyone.`
        );
        viewportRef.current?.resetWalkSpawn('campus');
        viewportRef.current?.resetMonster();
      },
      onPlayerPosed: (player) => {
        setCoopRoom((prev) => {
          if (!prev) return prev;
          const idx = prev.players.findIndex((p) => p.id === player.id);
          if (idx === -1) return prev;
          const players = prev.players.slice();
          players[idx] = player;
          return { ...prev, players };
        });
      },
      onPlayerRevived: (targetPlayerId, reviverName) => {
        horrorAudio.playReviveChime();
        setCoopPlayerId((currPid) => {
          if (currPid && targetPlayerId === currPid) {
            setLocalDowned(false);
            setActiveNote(`Revived by ${reviverName}! Keep moving!`);
          }
          return currPid;
        });
      },
      onFirstSolved: (challengeId, _teamId, teamName) => {
        horrorAudio.playReviveChime();
        const ch = CAMPUS_CODE_CHALLENGES.find((c) => c.id === challengeId);
        const title = ch ? ch.title : 'a campus terminal';
        setActiveNote(`${teamName} ✅ solved "${title}" first!`);
      },
      onTeamWon: (_teamId, teamName) => {
        horrorAudio.playReviveChime();
        setActiveNote(`${teamName} escaped first and won the course server race!`);
      },
      onMonsterSynced: (monster) => {
        setRemoteMonster(monster);
        viewportRef.current?.syncRemoteMonster(monster);
      },
      onMonsterNoise: (x, z, severity) => {
        viewportRef.current?.triggerMonsterNoise(x, z, severity);
      },
      onError: (message) => {
        setCoopBusy(false);
        setCoopError(message);
      },
    });
    return () => {
      if (jumpscareTimerRef.current !== null) {
        window.clearTimeout(jumpscareTimerRef.current);
      }
      coopClient.disconnect();
    };
  }, [applyCoopSnapshot, selectedDifficulty]);

  useEffect(() => {
    if (
      mode !== 'walk' ||
      escaped ||
      gameOver ||
      pauseOpen ||
      bagOpen ||
      gateOverrideOpen ||
      coopLobbyOpen ||
      activeTerminal ||
      appScreen !== 'playing'
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, escaped, gameOver, pauseOpen, bagOpen, gateOverrideOpen, coopLobbyOpen, activeTerminal, appScreen]);

  // Auto-save Campus Campaign Checkpoint to localStorage
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      appScreen !== 'playing' ||
      buildingMode !== 'campus' ||
      coopActive ||
      escaped ||
      gameOver
    ) {
      return;
    }
    const hasProgress =
      collectedBagItems.size > 0 ||
      collectedClueIds.size > 0 ||
      collectedKeyIds.size > 0 ||
      solvedChallengeIds.size > 0 ||
      flippedBreakerIds.size > 0;
    if (!hasProgress) return;
    const payload: CampusCheckpointSave = {
      version: 1,
      savedAt: Date.now(),
      difficulty: selectedDifficulty,
      language: selectedLanguage,
      course: selectedCourse,
      elapsedSec,
      livesRemaining,
      battery: Math.round(battery),
      collectedBagItems: Array.from(collectedBagItems),
      collectedClueIds: Array.from(collectedClueIds),
      collectedKeyIds: Array.from(collectedKeyIds),
      unlockedDoorIds: Array.from(unlockedDoorIds),
      solvedChallengeIds: Array.from(solvedChallengeIds),
      flippedBreakerIds: Array.from(flippedBreakerIds),
      collectedBatteryIds: Array.from(collectedBatteryIds),
      gateUnlocked,
      stats: runStats,
    };
    try {
      window.localStorage.setItem(CODEESCAPE_SAVE_KEY, serializeCampaignSave(payload));
      setSavedCheckpoint(payload);
    } catch {
      // ignore storage quota errors
    }
  }, [
    appScreen,
    buildingMode,
    coopActive,
    escaped,
    gameOver,
    selectedDifficulty,
    selectedCourse,
    selectedLanguage,
    livesRemaining,
    collectedBagItems,
    collectedClueIds,
    collectedKeyIds,
    unlockedDoorIds,
    solvedChallengeIds,
    flippedBreakerIds,
    collectedBatteryIds,
    gateUnlocked,
    runStats,
  ]);

  const handleToggleBag = useCallback(() => {
    setBagOpen((prev) => {
      if (!prev) {
        setBagPlayerPos(readPlayerPosFromDataset());
      }
      return !prev;
    });
  }, []);

  const handleToggleFlashlight = useCallback(() => {
    if (buildingMode === 'campus' && !collectedBagItems.has('flashlight')) {
      setActiveNote(
        'No flashlight in your bag yet! Search the dark east alley between ABE Building and Yellow Building.'
      );
      return;
    }
    setFlashlightOn((prev) => !prev);
  }, [buildingMode, collectedBagItems]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mode === 'walk') {
        if (activeTerminal) {
          setActiveTerminal(null);
          return;
        }
        if (gateOverrideOpen) {
          setGateOverrideOpen(false);
          return;
        }
        if (coopLobbyOpen) {
          setCoopLobbyOpen(false);
          return;
        }
        if (bagOpen) {
          setBagOpen(false);
          return;
        }
        if (keypadOpen) {
          setKeypadOpen(false);
          return;
        }
        if (activeHidingSpot) {
          setActiveHidingSpot(null);
          return;
        }
        if (buildingMode === 'campus') {
          setPauseOpen((p) => !p);
        } else {
          setAppScreen('inspector');
          setMode('inspector');
        }
        return;
      }

      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (mode === 'inspector' && appScreen === 'inspector' && (e.key === 'h' || e.key === 'H')) {
        setCollapsed((prev) => !prev);
      } else if (mode === 'walk' && appScreen === 'playing' && !escaped) {
        if (e.key === 'b' || e.key === 'B') {
          if (buildingMode === 'campus' && !activeTerminal) {
            handleToggleBag();
          }
        } else if (e.key === 'f' || e.key === 'F') {
          handleToggleFlashlight();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    mode,
    appScreen,
    buildingMode,
    activeTerminal,
    gateOverrideOpen,
    coopLobbyOpen,
    bagOpen,
    keypadOpen,
    activeHidingSpot,
    escaped,
    handleToggleBag,
    handleToggleFlashlight,
  ]);

  const showNotice = useCallback((msg: string) => {
    setExportNotice(msg);
    window.setTimeout(() => {
      setExportNotice((curr) => (curr === msg ? null : curr));
    }, 2800);
  }, []);

  const resetCampusCampaign = useCallback(
    (diffOverride?: DifficultyId) => {
      const activeDiff = diffOverride ?? selectedDifficulty;
      setLivesRemaining(DIFFICULTY_PRESETS[activeDiff].maxLives);
      setStamina(100);
      setStaminaExhausted(false);
      setBattery(100);
      setGameOver(false);
      setLocalDowned(false);
      setReviveTeammatePrompt(null);
      setRunStats({ totalSubmits: 0, correctSubmits: 0, hintsUsed: 0, timesCaught: 0 });
      setReportCard(null);
      setCollectedBagItems(new Set());
      setCollectedClueIds(new Set());
      setCollectedKeyIds(new Set());
      setUnlockedDoorIds(new Set());
      setSolvedChallengeIds(new Set());
      setCollectedBatteryIds(new Set());
      setFlippedBreakerIds(new Set());
      setGateUnlocked(false);
      setBagOpen(false);
      setGateOverrideOpen(false);
      setJumpscareActive(false);
      setMonsterThreat(0);
      setMonsterChasing(false);
      setPauseOpen(false);
      setActiveTerminal(null);
      setCodeDrafts({});
      setNearbyCampusPrompt(null);
      setActiveNote(
        'It is pitch dark! Look for glowing paper hints and search the east alley between ABE & Yellow Buildings for the Tactical Flashlight.'
      );
      setActiveHidingSpot(null);
      setWalkedInSpot(null);
      setEscaped(false);
      setElapsedSec(0);
      setFlashlightOn(true);
      setCurrentRoom('Main Entrance Avenue');
      setActiveFloor(0);
      viewportRef.current?.resetSurvivalMeters();
      viewportRef.current?.resetMonster();
    },
    [selectedDifficulty]
  );

  const handleToggleFullscreen = useCallback(() => {
    void toggleFullscreenAndLandscape().then((next) => {
      setIsFullscreen(next);
    });
  }, []);

  const handleToggleLandscape = useCallback(() => {
    setForcedLandscape((prev) => {
      const next = !prev;
      if (next) {
        setRotatePromptDismissed(true);
        void requestFullscreenAndLandscape().then((res) => {
          setIsFullscreen(res.fullscreen);
        });
      }
      return next;
    });
  }, []);

  const handleResumeCheckpoint = useCallback(() => {
    if (!savedCheckpoint) return;
    horrorAudio.unlock();
    if (viewportMeta.isTouchEnv) {
      void requestFullscreenAndLandscape().then((res) => {
        setIsFullscreen(res.fullscreen);
      });
    }
    setSelectedDifficulty(savedCheckpoint.difficulty);
    setSelectedLanguage(savedCheckpoint.language);
    if (savedCheckpoint.course) {
      setSelectedCourse(savedCheckpoint.course);
    }
    setLivesRemaining(savedCheckpoint.livesRemaining);
    setBattery(savedCheckpoint.battery);
    setStamina(100);
    setStaminaExhausted(false);
    setGameOver(false);
    setLocalDowned(false);
    setReportCard(null);
    setRunStats(savedCheckpoint.stats);
    setCollectedBagItems(new Set(savedCheckpoint.collectedBagItems));
    setCollectedClueIds(new Set(savedCheckpoint.collectedClueIds));
    setCollectedKeyIds(new Set(savedCheckpoint.collectedKeyIds));
    setUnlockedDoorIds(new Set(savedCheckpoint.unlockedDoorIds));
    setSolvedChallengeIds(new Set(savedCheckpoint.solvedChallengeIds));
    setFlippedBreakerIds(new Set(savedCheckpoint.flippedBreakerIds));
    setCollectedBatteryIds(new Set(savedCheckpoint.collectedBatteryIds));
    setGateUnlocked(savedCheckpoint.gateUnlocked);
    setElapsedSec(savedCheckpoint.elapsedSec);
    setEscaped(false);
    setPauseOpen(false);
    setBagOpen(false);
    setGateOverrideOpen(false);
    setActiveTerminal(null);
    setActiveNote(
      `Resumed checkpoint (${savedCheckpoint.solvedChallengeIds.length}/24 challenges cleared). Keep moving!`
    );
    setBuildingMode('campus');
    setFloorFilter('all');
    setRoofCutaway(false);
    setMode('walk');
    setAppScreen('playing');
    viewportRef.current?.resetWalkSpawn('campus');
    viewportRef.current?.resetMonster();
    viewportRef.current?.setBatteryLevel(savedCheckpoint.battery);
  }, [savedCheckpoint, viewportMeta.isTouchEnv]);

  const handleToggleMute = useCallback(() => {
    setAudioMuted((prev) => {
      const next = !prev;
      horrorAudio.setMuted(next);
      return next;
    });
  }, []);

  const handleRefreshCourses = useCallback(() => {
    void coopClient
      .connect()
      .then(() => {
        coopClient.send({ type: 'course:list' });
      })
      .catch(() => {
        // Fallback to REST directory if WS is temporarily unavailable
        fetch('/api/courses')
          .then((r) => r.json())
          .then((d) => {
            if (Array.isArray(d?.courses)) setCourseDirectory(d.courses);
          })
          .catch(() => undefined);
      });
  }, []);

  const handleJoinCourseTeam = useCallback(
    async (course: CourseId, name: string, opts: { teamId?: string; teamName?: string }) => {
      horrorAudio.unlock();
      setCoopBusy(true);
      setCoopError(null);
      try {
        await coopClient.connect();
        coopClient.send({
          type: 'course:join',
          course,
          name,
          teamId: opts.teamId,
          teamName: opts.teamName,
          language: selectedLanguage,
        });
      } catch {
        setCoopBusy(false);
        setCoopError('Could not connect to course server. Try again.');
      }
    },
    [selectedLanguage]
  );

  const handleSwitchCourseTeam = useCallback(
    (opts: { teamId?: string; teamName?: string }) => {
      setCoopError(null);
      coopClient.send({
        type: 'course:switch-team',
        teamId: opts.teamId,
        teamName: opts.teamName,
      });
    },
    []
  );

  const handleCreateCoopRoom = useCallback(
    async (name: string) => {
      horrorAudio.unlock();
      setCoopBusy(true);
      setCoopError(null);
      try {
        await coopClient.connect();
        coopClient.send({ type: 'room:create', name, language: selectedLanguage });
      } catch {
        setCoopBusy(false);
        setCoopError('Could not connect to co-op server. Try again.');
      }
    },
    [selectedLanguage]
  );

  const handleJoinCoopRoom = useCallback(async (code: string, name: string) => {
    horrorAudio.unlock();
    setCoopBusy(true);
    setCoopError(null);
    try {
      await coopClient.connect();
      coopClient.send({ type: 'room:join', code, name });
    } catch {
      setCoopBusy(false);
      setCoopError('Could not connect to co-op server. Try again.');
    }
  }, []);

  const handleLeaveCoopRoom = useCallback(() => {
    coopClient.leaveRoom();
    setCoopRoom(null);
    setCoopPlayerId(null);
    setRemoteMonster(null);
    setCoopError(null);
  }, []);

  const handleStartCoopGame = useCallback(() => {
    if (!coopRoom) return;
    horrorAudio.unlock();
    if (viewportMeta.isTouchEnv) {
      void requestFullscreenAndLandscape().then((res) => {
        setIsFullscreen(res.fullscreen);
      });
    }
    if (coopRoom.started) {
      setCoopLobbyOpen(false);
      setBuildingMode('campus');
      setMode('walk');
      setAppScreen('playing');
      return;
    }
    coopClient.send({ type: 'game:start' });
  }, [coopRoom, viewportMeta.isTouchEnv]);

  const handleStartCampusGame = useCallback(() => {
    horrorAudio.unlock();
    if (viewportMeta.isTouchEnv) {
      void requestFullscreenAndLandscape().then((res) => {
        setIsFullscreen(res.fullscreen);
      });
    }
    resetCampusCampaign();
    setBuildingMode('campus');
    setFloorFilter('all');
    setRoofCutaway(false);
    setMode('walk');
    setAppScreen('playing');
    viewportRef.current?.resetWalkSpawn('campus');
  }, [resetCampusCampaign, viewportMeta.isTouchEnv]);

  const handleSelectBuilding = useCallback((next: BuildingMode) => {
    setBuildingMode(next);
    setActiveHidingSpot(null);
    setWalkedInSpot(null);
    setKeypadOpen(false);
    setBagOpen(false);
    setPauseOpen(false);
    setActiveTerminal(null);
    setFloorFilter('all');
    if (next === 'campus') {
      setCameraPreset('campus-overview');
      setRoofCutaway(false);
      setCurrentRoom('Main Entrance Avenue');
      setActiveFloor(0);
      viewportRef.current?.resetWalkSpawn('campus');
    } else if (next === 'plaza') {
      setCameraPreset('plaza-front');
      setRoofCutaway(false);
      setCurrentRoom('Spacious Campus Front Lawn');
      setActiveFloor(0);
      viewportRef.current?.resetWalkSpawn('plaza');
    } else if (next === 'coe') {
      setCameraPreset('coe-front');
      setRoofCutaway(false);
      setCurrentRoom('COE Campus Lawn');
      setActiveFloor(0);
      viewportRef.current?.resetWalkSpawn('coe');
    } else if (next === 'osas') {
      setCameraPreset('osas-front');
      setRoofCutaway(false);
      setCurrentRoom('OSAS Lawn & Stepping Path');
      setActiveFloor(0);
      viewportRef.current?.resetWalkSpawn('osas');
    } else {
      setCameraPreset('overview');
      setRoofCutaway(true);
      setCurrentRoom('3F Bedroom');
      setActiveFloor(2);
      viewportRef.current?.resetWalkSpawn('house');
    }
    setCameraRequestNonce((n) => n + 1);
  }, []);

  const handleSelectFloor = useCallback(
    (floor: FloorFilterId) => {
      setFloorFilter(floor);
      if (buildingMode === 'plaza') {
        setCameraPreset(floor === '1' ? 'plaza-interior-2f' : 'plaza-front');
        setRoofCutaway(floor !== 'all');
      } else {
        setCameraPreset('overview');
        setRoofCutaway(true);
      }
      setCameraRequestNonce((n) => n + 1);
    },
    [buildingMode]
  );

  const handleSelectCamera = useCallback(
    (cam: AnyCameraId) => {
      setCameraPreset(cam);
      if (buildingMode === 'campus') {
        setFloorFilter('all');
      } else if (buildingMode === 'plaza') {
        setRoofCutaway(cam === 'plaza-interior-2f');
        setFloorFilter(cam === 'plaza-interior-2f' || cam === 'plaza-2f-balcony' ? '1' : 'all');
      } else if (buildingMode === 'coe') {
        setRoofCutaway(cam === 'coe-interior');
      } else if (buildingMode === 'osas') {
        setRoofCutaway(cam === 'osas-lobby' || cam === 'osas-wings');
      } else {
        const room = ROOM_VIEWS.find((r) => r.id === cam);
        if (cam === 'overview') {
          setRoofCutaway(true);
        } else if (cam === 'exterior') {
          setFloorFilter('all');
          setRoofCutaway(false);
        } else if (room) {
          setFloorFilter(room.floor);
          setRoofCutaway(false);
        }
      }
      setCameraRequestNonce((n) => n + 1);
    },
    [buildingMode]
  );

  const handleEnterWalkMode = useCallback(() => {
    if (buildingMode === 'campus') {
      handleStartCampusGame();
      return;
    }
    viewportRef.current?.resetWalkSpawn(buildingMode);
    if (buildingMode === 'plaza') {
      setCurrentRoom('Spacious Campus Front Lawn');
      setActiveFloor(0);
    } else if (buildingMode === 'coe') {
      setCurrentRoom('COE Campus Lawn');
      setActiveFloor(0);
    } else if (buildingMode === 'osas') {
      setCurrentRoom('OSAS Lawn & Stepping Path');
      setActiveFloor(0);
    } else {
      setCurrentRoom('3F Bedroom');
      setActiveFloor(2);
    }
    setNearbyInteractable(null);
    setActiveHidingSpot(null);
    setWalkedInSpot(null);
    setKeypadOpen(false);
    setMode('walk');
    setAppScreen('playing');
  }, [buildingMode, handleStartCampusGame]);

  const handleResetRun = useCallback(() => {
    if (buildingMode === 'campus') {
      handleStartCampusGame();
      return;
    }
    setPuzzleSeed((s) => s + 137);
    setOpenedIds([]);
    setDiscoveredClues([]);
    setActiveNote(null);
    setActiveHidingSpot(null);
    setWalkedInSpot(null);
    setExitUnlocked(false);
    setEscaped(false);
    setKeypadOpen(false);
    setElapsedSec(0);
    viewportRef.current?.resetWalkSpawn(buildingMode);
    setCurrentRoom(
      buildingMode === 'plaza'
        ? 'Spacious Campus Front Lawn'
        : buildingMode === 'coe'
          ? 'COE Campus Lawn'
          : buildingMode === 'osas'
            ? 'OSAS Lawn & Stepping Path'
            : '3F Bedroom'
    );
    setActiveFloor(buildingMode === 'house' ? 2 : 0);
  }, [buildingMode, handleStartCampusGame]);

  const handleCampusInteract = useCallback(
    (prompt: CampusInteractPrompt) => {
      horrorAudio.unlock();
      if (prompt.kind === 'paper-clue') {
        const clue = prompt.clue;
        setCollectedClueIds((prev) => {
          const next = new Set(prev);
          next.add(clue.id);
          return next;
        });
        horrorAudio.playPickup();
        setNearbyCampusPrompt(null);
        setActiveNote(`Note saved to Bag [B] — "${clue.title}": ${clue.body.slice(0, 120)}${clue.body.length > 120 ? '…' : ''}`);
        if (coopRoom) {
          coopClient.send({ type: 'shared:clue', clueId: clue.id });
        }
        return;
      }

      if (prompt.kind === 'bag-item') {
        const kind = prompt.item.itemKind;
        setCollectedBagItems((prev) => {
          const next = new Set(prev);
          next.add(kind);
          return next;
        });
        horrorAudio.playPickup();
        setNearbyCampusPrompt(null);
        if (coopRoom) {
          coopClient.send({ type: 'shared:bag', itemKind: kind });
        }
        if (kind === 'flashlight') {
          setFlashlightOn(true);
          setActiveNote(
            'Tactical Flashlight stored [F]! WARNING: The Hollow Keeper is now hunting the campus—light draws it from farther away.'
          );
        } else {
          setActiveNote(
            'DEBESMSCAT Campus Map stored in Bag [B]! Now look along the East Woods gravel trail for the Student Center Key.'
          );
        }
        return;
      }

      if (prompt.kind === 'battery-pack') {
        const bp = prompt.batteryPack;
        setCollectedBatteryIds((prev) => {
          const next = new Set(prev);
          next.add(bp.id);
          return next;
        });
        const nextBat = Math.min(100, battery + bp.chargeAmount);
        setBattery(nextBat);
        viewportRef.current?.setBatteryLevel(nextBat);
        horrorAudio.playBatteryPickup();
        setNearbyCampusPrompt(null);
        setActiveNote(`Recharged Flashlight Battery (+${bp.chargeAmount}%) — ${bp.label}.`);
        if (coopRoom) {
          coopClient.send({ type: 'shared:battery', batteryId: bp.id });
        }
        return;
      }

      if (prompt.kind === 'breaker-box') {
        const brk = prompt.breaker;
        setFlippedBreakerIds((prev) => {
          const next = new Set(prev);
          next.add(brk.id);
          return next;
        });
        horrorAudio.playBreakerFlip();
        setNearbyCampusPrompt(null);
        setActiveNote(
          `${brk.label} restored! ${brk.buildingLabel} Quiz Terminal is now powered on.`
        );
        if (coopRoom) {
          coopClient.send({ type: 'shared:breaker', breakerId: brk.id });
        }
        return;
      }

      if (prompt.kind === 'key') {
        const kp = prompt.keyPickup;
        setCollectedKeyIds((prev) => {
          const next = new Set(prev);
          next.add(kp.id);
          return next;
        });
        horrorAudio.playPickup();
        setNearbyCampusPrompt(null);
        if (coopRoom) {
          coopClient.send({ type: 'shared:key', keyId: kp.id });
        }
        setActiveNote(
          kp.id === 'key-main-gate'
            ? 'Collected MAIN GATE MASTER KEY! Sprint to the Main Gate Override Console — the Hollow Keeper is right behind you!'
            : `Collected ${kp.name}! Go to ${kp.targetBuildingLabel} and press [E] at the door.`
        );
        return;
      }

      if (prompt.kind === 'locked-door') {
        if (!prompt.hasKey) {
          setActiveNote(
            `${prompt.door.buildingLabel} is LOCKED. Requires ${prompt.door.keyName}.`
          );
          return;
        }
        const doorsToUnlock = getDoorIdsForBuilding(prompt.door.buildingKey);
        setUnlockedDoorIds((prev) => {
          const next = new Set(prev);
          doorsToUnlock.forEach((id) => next.add(id));
          return next;
        });
        horrorAudio.playPickup();
        if (coopRoom) {
          coopClient.send({ type: 'shared:door', doorIds: doorsToUnlock });
        }
        setActiveNote(`Unlocked ${prompt.door.buildingLabel}! Enter and locate the Quiz Terminal.`);
        return;
      }

      if (prompt.kind === 'main-gate') {
        setGateOverrideOpen(true);
        return;
      }

      if (prompt.kind === 'terminal') {
        if (!prompt.unlocked) {
          setActiveNote(
            'This floor terminal is locked. Clear the lower-floor challenge in the 3F Haunted House first!'
          );
          return;
        }
        if (prompt.breakerTripped) {
          horrorAudio.playWrongCode();
          setActiveNote(
            `Terminal is UNPOWERED! Find and flip "${prompt.requiredBreakerLabel ?? 'Building Breaker'}" inside this building first.`
          );
          return;
        }
        setActiveTerminal(prompt.challenge);
      }
    },
    [coopRoom, battery]
  );

  const handleReviveTeammate = useCallback((targetPlayerId: string, targetName: string) => {
    horrorAudio.playReviveChime();
    coopClient.send({ type: 'shared:revive', targetPlayerId });
    setActiveNote(`Revived ${targetName}! Watch your backs.`);
  }, []);

  const handleChallengeSolved = useCallback(
    (challenge: CampusChallengeSpec) => {
      horrorAudio.playStageClear();
      setRunStats((prev) => ({
        ...prev,
        totalSubmits: prev.totalSubmits + 1,
        correctSubmits: prev.correctSubmits + 1,
      }));
      setSolvedChallengeIds((prev) => {
        const next = new Set(prev);
        next.add(challenge.id);
        return next;
      });
      if (coopRoom) {
        coopClient.send({ type: 'shared:challenge', challengeId: challenge.id });
      }
      setActiveNote(challenge.nextHintOnClear);
    },
    [coopRoom]
  );

  const handleWrongTerminalSubmit = useCallback(() => {
    horrorAudio.playWrongCode();
    setRunStats((prev) => ({ ...prev, totalSubmits: prev.totalSubmits + 1 }));
    const pos = readPlayerPosFromDataset();
    viewportRef.current?.triggerMonsterNoise(pos.x, pos.z, 'loud');
    if (coopRoom) {
      coopClient.send({ type: 'monster:noise', x: pos.x, z: pos.z, severity: 'loud' });
    }
    setActiveNote('Wrong code alarm triggered! That noise may have drawn the Hollow Keeper!');
  }, [coopRoom]);

  const handleHintUsed = useCallback(() => {
    setRunStats((prev) => ({ ...prev, hintsUsed: prev.hintsUsed + 1 }));
  }, []);

  const handleMonsterCapture = useCallback(() => {
    horrorAudio.playJumpscare();
    setActiveTerminal(null);
    setBagOpen(false);
    setGateOverrideOpen(false);
    setActiveHidingSpot(null);
    setJumpscareActive(true);
    setRunStats((prev) => ({ ...prev, timesCaught: prev.timesCaught + 1 }));

    const squadAlive = Boolean(coopRoom && coopRoom.started && coopRoom.players.length > 1);
    if (squadAlive) {
      setLocalDowned(true);
      if (jumpscareTimerRef.current !== null) {
        window.clearTimeout(jumpscareTimerRef.current);
      }
      jumpscareTimerRef.current = window.setTimeout(() => {
        jumpscareTimerRef.current = null;
        setJumpscareActive(false);
        setActiveNote('You were downed by the Hollow Keeper! Crawl toward a teammate for a [E] revive.');
      }, 1600);
      return;
    }

    const allowPermadeath = DIFFICULTY_PRESETS[selectedDifficulty].allowPermadeath;
    const nextLives = allowPermadeath ? Math.max(0, livesRemaining - 1) : Math.max(1, livesRemaining - 1);
    setLivesRemaining(nextLives);

    if (jumpscareTimerRef.current !== null) {
      window.clearTimeout(jumpscareTimerRef.current);
    }
    jumpscareTimerRef.current = window.setTimeout(() => {
      jumpscareTimerRef.current = null;
      setJumpscareActive(false);
      if (allowPermadeath && nextLives <= 0) {
        setGameOver(true);
        try {
          window.localStorage.removeItem(CODEESCAPE_SAVE_KEY);
          setSavedCheckpoint(null);
        } catch {
          // ignore
        }
        return;
      }
      viewportRef.current?.respawnAtCheckpoint();
      setActiveNote(
        `You escaped its grasp back to the Main Gate checkpoint (${nextLives} ${
          nextLives === 1 ? 'life' : 'lives'
        } left).`
      );
    }, 1600);
  }, [coopRoom, selectedDifficulty, livesRemaining]);

  const handleGateOverrideSuccess = useCallback(() => {
    horrorAudio.playStageClear();
    setGateOverrideOpen(false);
    setGateUnlocked(true);
    if (coopRoom) {
      coopClient.send({ type: 'shared:gate' });
    }
    setActiveNote('GATE OVERRIDE ACCEPTED! Run south past the iron gates (Z > 191.5) to escape!');
  }, [coopRoom]);

  const handleInteract = useCallback(
    (item: InteractableSpec) => {
      if (item.kind === 'keypad') {
        setKeypadOpen(true);
        return;
      }

      if (item.kind === 'wardrobe' || item.kind === 'locker' || item.kind === 'cabinet') {
        setOpenedIds((prev) =>
          prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id]
        );
      }

      if (item.clueIndex !== undefined) {
        const clue = puzzle.clues.find((c) => c.index === item.clueIndex);
        if (clue) {
          setDiscoveredClues((prev) =>
            prev.includes(clue.index) ? prev : [...prev, clue.index]
          );
          setActiveNote(clue.noteText);
        }
      } else {
        setActiveNote(`Searched ${item.label} — empty.`);
      }
    },
    [puzzle.clues]
  );

  const handleToggleHide = useCallback((item: InteractableSpec | null) => {
    setActiveHidingSpot(item);
  }, []);

  const handleSubmitCode = useCallback(
    (entered: string) => {
      if (checkEscapeCode(entered, puzzle.code)) {
        setExitUnlocked(true);
        setKeypadOpen(false);
        setActiveNote('1F Exit Door unlocked! Step out onto the porch to escape.');
        return true;
      }
      return false;
    },
    [puzzle.code]
  );

  const handleWalkStatusChange = useCallback(
    (status: {
      currentRoom: string;
      activeFloor: FloorIndex;
      nearbyInteractable: InteractableSpec | null;
      walkedInSpot: InteractableSpec | null;
      escaped: boolean;
    }) => {
      setCurrentRoom(status.currentRoom);
      setActiveFloor(status.activeFloor);
      setNearbyInteractable(status.nearbyInteractable);
      setWalkedInSpot(status.walkedInSpot);
      if (status.walkedInSpot?.clueIndex !== undefined) {
        const clue = puzzle.clues.find((c) => c.index === status.walkedInSpot!.clueIndex);
        if (clue) {
          setDiscoveredClues((prev) =>
            prev.includes(clue.index) ? prev : [...prev, clue.index]
          );
          setActiveNote(clue.noteText);
        }
      }
      if (status.escaped) {
        setActiveHidingSpot(null);
        setWalkedInSpot(null);
        setBagOpen(false);
        setGateOverrideOpen(false);
        setActiveTerminal(null);
        setPauseOpen(false);
        setEscaped(true);
        if (buildingMode === 'campus') {
          const card = computeEscapeReportCard({
            stats: runStats,
            elapsedSec,
            clearedBuildings: clearedBuildingsCount,
            difficulty: selectedDifficulty,
            language: selectedLanguage,
            course: selectedCourse,
          });
          setReportCard(card);
          setBestRecords((prev) => {
            const next = mergeBestRecord(prev, card);
            try {
              window.localStorage.setItem(CODEESCAPE_BEST_KEY, JSON.stringify(next));
              window.localStorage.removeItem(CODEESCAPE_SAVE_KEY);
              setSavedCheckpoint(null);
            } catch {
              // ignore storage errors
            }
            return next;
          });
        }
        if (coopRoom) {
          coopClient.send({ type: 'shared:escape' });
        }
      }
    },
    [
      puzzle.clues,
      coopRoom,
      buildingMode,
      runStats,
      elapsedSec,
      clearedBuildingsCount,
      selectedDifficulty,
      selectedCourse,
      selectedLanguage,
    ]
  );

  const handleExportGLB = useCallback(async () => {
    if (!viewportRef.current || isExporting) return;
    setIsExporting(true);
    try {
      await viewportRef.current.exportGLB();
      showNotice(
        buildingMode === 'campus'
          ? 'Exported Full Campus & Road .GLB'
          : buildingMode === 'plaza'
            ? 'Exported 2-Story Campus Plaza .GLB'
            : buildingMode === 'coe'
              ? 'Exported College of Education .GLB'
              : buildingMode === 'osas'
                ? 'Exported DEBESMSCAT OSAS .GLB'
                : 'Exported 3-Story House .GLB'
      );
    } catch {
      showNotice('GLB export failed');
    } finally {
      setIsExporting(false);
    }
  }, [buildingMode, isExporting, showNotice]);

  const handleExportOBJ = useCallback(() => {
    if (!viewportRef.current) return;
    viewportRef.current.exportOBJ();
    showNotice(
      buildingMode === 'campus'
        ? 'Exported Full Campus & Road .OBJ'
        : buildingMode === 'plaza'
          ? 'Exported 2-Story Campus Plaza .OBJ'
          : buildingMode === 'coe'
            ? 'Exported College of Education .OBJ'
            : buildingMode === 'osas'
              ? 'Exported DEBESMSCAT OSAS .OBJ'
              : 'Exported 3-Story House .OBJ'
    );
  }, [buildingMode, showNotice]);

  const handleCapturePNG = useCallback(() => {
    if (!viewportRef.current) return;
    viewportRef.current.capturePNG();
    showNotice('Saved viewport .PNG');
  }, [showNotice]);

  if (storyIntroOpen) {
    return (
      <StoryIntroViewport
        onExitToCampusInspector={() => {
          setStoryIntroOpen(false);
        }}
      />
    );
  }

  const activeDraftKey = activeTerminal ? `${activeTerminal.id}:${selectedLanguage}` : '';
  const initialTerminalCode = activeTerminal
    ? codeDrafts[activeDraftKey] ?? activeTerminal.starterCode[selectedLanguage]
    : '';

  return (
    <main
      data-rotated-landscape={String(rotatedLandscape)}
      className={
        rotatedLandscape
          ? 'fixed top-0 left-0 w-[100dvh] h-[100vw] translate-x-[100vw] rotate-90 origin-top-left overflow-hidden bg-[#08090b] select-none'
          : 'relative w-screen h-[100dvh] overflow-hidden bg-[#08090b] select-none'
      }
    >
      <HorrorViewport
        ref={viewportRef}
        buildingMode={buildingMode}
        mode={mode}
        lighting={lighting}
        flicker={flicker}
        floorFilter={floorFilter}
        roofCutaway={roofCutaway}
        flashlightOn={effectiveFlashlightOn}
        cameraPreset={cameraPreset}
        cameraRequestNonce={cameraRequestNonce}
        openedIds={openedIds}
        activeHidingSpot={activeHidingSpot}
        exitUnlocked={exitUnlocked}
        studyDigit={puzzle.clues[1].digit}
        keypadOpen={keypadOpen}
        escaped={escaped}
        inputFrozen={inputFrozen}
        difficulty={selectedDifficulty}
        localDowned={localDowned}
        rotatedLandscape={rotatedLandscape}
        touchInputRef={touchInputRef}
        campusLockState={campusLockState}
        collectedBagItems={collectedBagItems}
        collectedClueIds={collectedClueIds}
        collectedKeyIds={collectedKeyIds}
        solvedChallengeIds={solvedChallengeIds}
        collectedBatteryIds={collectedBatteryIds}
        flippedBreakerIds={flippedBreakerIds}
        coopActive={coopActive}
        coopIsHost={coopIsHost}
        coopPlayerId={coopPlayerId}
        coopTeamId={coopRoom?.teamId ?? null}
        remotePlayers={coopRoom?.players}
        remoteMonster={remoteMonster}
        onSceneStats={setStats}
        onWalkStatusChange={handleWalkStatusChange}
        onInteract={handleInteract}
        onToggleHide={handleToggleHide}
        onCampusPromptChange={setNearbyCampusPrompt}
        onCampusInteract={handleCampusInteract}
        onMonsterThreat={(threat, chasing) => {
          setMonsterThreat(threat);
          setMonsterChasing(chasing);
        }}
        onMonsterCapture={handleMonsterCapture}
        onStaminaChange={(nextStam, exhausted) => {
          setStamina(nextStam);
          setStaminaExhausted(exhausted);
        }}
        onBatteryChange={setBattery}
        onReviveTeammatePrompt={setReviveTeammatePrompt}
        onReviveTeammate={handleReviveTeammate}
        onLocalPose={(pose) => coopClient.sendPoseThrottled(pose)}
        onMonsterBroadcast={(snap) => coopClient.sendMonsterThrottled(snap)}
      />

      {appScreen === 'title' && (
        <MainMenuOverlay
          selectedCourse={selectedCourse}
          selectedDifficulty={selectedDifficulty}
          savedCheckpoint={savedCheckpoint}
          bestRecords={bestRecords}
          isFullscreen={isFullscreen}
          isTouchEnv={viewportMeta.isTouchEnv}
          rotatedLandscape={rotatedLandscape}
          isPortrait={isPortrait}
          onToggleFullscreen={handleToggleFullscreen}
          onToggleLandscape={handleToggleLandscape}
          onSelectCourse={setSelectedCourse}
          onSelectDifficulty={(diff) => {
            setSelectedDifficulty(diff);
            setLivesRemaining(DIFFICULTY_PRESETS[diff].maxLives);
          }}
          onResumeCheckpoint={handleResumeCheckpoint}
          onStartGame={handleStartCampusGame}
          onOpenCoopLobby={() => {
            horrorAudio.unlock();
            setCoopError(null);
            setCoopLobbyOpen(true);
          }}
          onOpenStoryIntro={() => setStoryIntroOpen(true)}
          onOpenInspector={() => {
            setAppScreen('inspector');
            setMode('inspector');
            setCameraPreset('campus-overview');
            setCameraRequestNonce((n) => n + 1);
          }}
        />
      )}

      {appScreen === 'inspector' && mode === 'inspector' && (
        <>
          <header className="fixed top-0 left-0 right-0 z-20 flex flex-wrap items-center justify-between gap-2 sm:gap-4 px-3 sm:px-5 py-2.5 sm:py-4 pointer-events-none">
            <div className="pointer-events-auto flex flex-col gap-0.5 min-w-0 bg-[#08090b]/88 border border-white/10 rounded-md px-3 py-1.5">
              <h1 className="font-display text-sm sm:text-xl font-semibold tracking-wide text-[#f2efe9] whitespace-nowrap">
                {buildingMode === 'campus'
                  ? 'DEBESMSCAT · Campus'
                  : buildingMode === 'plaza'
                    ? 'DEBESMSCAT · 2F'
                    : buildingMode === 'coe'
                      ? 'DEBESMSCAT · Educ'
                      : buildingMode === 'osas'
                        ? 'DEBESMSCAT · OSAS'
                        : 'CodeEscape'}
              </h1>
              <div className="flex items-center gap-2 text-[11px] sm:text-xs text-[#b5b1a8] truncate">
                <span>
                  {buildingMode === 'campus'
                    ? 'All 25 Landmarks + Campus Loop'
                    : buildingMode === 'plaza'
                      ? '2-Story Campus Plaza'
                      : buildingMode === 'coe'
                        ? 'College of Education'
                        : buildingMode === 'osas'
                          ? 'Student Services Building'
                          : '3-Story · 12 Rooms'}
                </span>
                <span className="hidden sm:inline" aria-hidden="true">·</span>
                <span className="hidden sm:inline font-mono-tabular">
                  {stats.triangles.toLocaleString()} tris
                </span>
              </div>
            </div>

            <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0 max-w-full">
              {exportNotice && (
                <span
                  role="status"
                  className="hidden md:inline-block text-xs text-[#d4d1ca] bg-[#14171e] border border-white/12 px-3 py-1.5 rounded-md whitespace-nowrap"
                >
                  {exportNotice}
                </span>
              )}

              <div
                className="flex items-center bg-[#0e1015]/95 border border-white/14 rounded-md p-0.5 overflow-x-auto max-w-full"
                role="group"
                aria-label="Building Switcher"
              >
                <button
                  type="button"
                  onClick={() => handleSelectBuilding('campus')}
                  aria-pressed={buildingMode === 'campus'}
                  className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    buildingMode === 'campus'
                      ? 'bg-[#e6e4e0] text-[#08090b]'
                      : 'text-[#b5b1a8] hover:text-white'
                  }`}
                >
                  <MapIcon className="w-3.5 h-3.5 hidden sm:inline" aria-hidden="true" />
                  <span>Campus</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectBuilding('plaza')}
                  aria-pressed={buildingMode === 'plaza'}
                  className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    buildingMode === 'plaza'
                      ? 'bg-[#e6e4e0] text-[#08090b]'
                      : 'text-[#b5b1a8] hover:text-white'
                  }`}
                >
                  <Landmark className="w-3.5 h-3.5 hidden sm:inline" aria-hidden="true" />
                  <span>2F Plaza</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectBuilding('coe')}
                  aria-pressed={buildingMode === 'coe'}
                  className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    buildingMode === 'coe'
                      ? 'bg-[#e6e4e0] text-[#08090b]'
                      : 'text-[#b5b1a8] hover:text-white'
                  }`}
                >
                  <GraduationCap className="w-3.5 h-3.5 hidden sm:inline" aria-hidden="true" />
                  <span>Educ</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectBuilding('osas')}
                  aria-pressed={buildingMode === 'osas'}
                  className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    buildingMode === 'osas'
                      ? 'bg-[#e6e4e0] text-[#08090b]'
                      : 'text-[#b5b1a8] hover:text-white'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5 hidden sm:inline" aria-hidden="true" />
                  <span>OSAS</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectBuilding('house')}
                  aria-pressed={buildingMode === 'house'}
                  className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    buildingMode === 'house'
                      ? 'bg-[#e6e4e0] text-[#08090b]'
                      : 'text-[#b5b1a8] hover:text-white'
                  }`}
                >
                  <Home className="w-3.5 h-3.5 hidden sm:inline" aria-hidden="true" />
                  <span>3F House</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setAppScreen('title')}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-[11px] sm:text-xs font-medium text-[#e5e2dc] bg-[#14171f] hover:bg-[#1e222e] border border-white/14 rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[34px] sm:min-h-[36px]"
              >
                <Home className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Main Menu</span>
              </button>

              <button
                type="button"
                onClick={() => setStoryIntroOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-[11px] sm:text-xs font-medium text-[#e5e2dc] bg-[#14171f] hover:bg-[#1e222e] border border-white/14 rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[34px] sm:min-h-[36px]"
              >
                <Film className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Story Intro</span>
              </button>

              <button
                type="button"
                data-start="true"
                onClick={handleEnterWalkMode}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-4 py-2 text-[11px] sm:text-xs font-medium text-white bg-[#991b1b] hover:bg-[#b91c1c] border border-[#dc2626]/60 rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[34px] sm:min-h-[36px]"
              >
                <Footprints className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{buildingMode === 'house' ? 'Walk 3F -> Exit' : 'Walk & Play'}</span>
              </button>
            </div>
          </header>

          <StudioDock
            buildingMode={buildingMode}
            lighting={lighting}
            flicker={flicker}
            floorFilter={floorFilter}
            roofCutaway={roofCutaway}
            cameraPreset={cameraPreset}
            collapsed={collapsed}
            isExporting={isExporting}
            onToggleCollapse={() => setCollapsed((c) => !c)}
            onSelectLighting={setLighting}
            onToggleFlicker={() => setFlicker((f) => !f)}
            onSelectFloor={handleSelectFloor}
            onToggleRoofCutaway={() => setRoofCutaway((r) => !r)}
            onSelectCamera={handleSelectCamera}
            onExportGLB={handleExportGLB}
            onExportOBJ={handleExportOBJ}
            onCapturePNG={handleCapturePNG}
          />
        </>
      )}

      {appScreen === 'playing' && mode === 'walk' && (
        <>
          <WalkHud
            buildingMode={buildingMode}
            currentRoom={currentRoom}
            activeFloor={activeFloor}
            clues={puzzle.clues}
            discoveredClueIndices={discoveredClues}
            activeNote={activeNote}
            nearbyInteractable={nearbyInteractable}
            activeHidingSpot={activeHidingSpot}
            walkedInSpot={walkedInSpot}
            flashlightOn={effectiveFlashlightOn}
            exitUnlocked={exitUnlocked}
            keypadOpen={keypadOpen}
            escaped={escaped}
            gameOver={gameOver}
            elapsedSec={elapsedSec}
            selectedLanguage={selectedLanguage}
            selectedCourse={selectedCourse}
            difficulty={selectedDifficulty}
            livesRemaining={livesRemaining}
            maxLives={DIFFICULTY_PRESETS[selectedDifficulty].maxLives}
            stamina={stamina}
            staminaExhausted={staminaExhausted}
            battery={battery}
            localDowned={localDowned}
            reviveTeammatePrompt={reviveTeammatePrompt}
            reportCard={reportCard}
            collectedBagItems={collectedBagItems}
            collectedClueIds={collectedClueIds}
            collectedKeyIds={collectedKeyIds}
            unlockedDoorIds={unlockedDoorIds}
            solvedChallengeIds={solvedChallengeIds}
            flippedBreakerIds={flippedBreakerIds}
            gateUnlocked={gateUnlocked}
            nearbyCampusPrompt={nearbyCampusPrompt}
            modalOpen={modalOpen}
            pauseOpen={pauseOpen}
            audioMuted={audioMuted}
            isTouchEnv={viewportMeta.isTouchEnv}
            isFullscreen={isFullscreen}
            rotatedLandscape={rotatedLandscape}
            isPortrait={isPortrait}
            monsterThreat={monsterThreat}
            monsterChasing={monsterChasing}
            coopRoomCode={coopRoom?.code ?? null}
            coopPlayerCount={
              coopRoom?.mode === 'course' && coopRoom.teamId
                ? coopRoom.players.filter((p) => p.teamId === coopRoom.teamId).length
                : coopRoom?.players.length ?? 0
            }
            coopCourseLabel={
              coopRoom?.mode === 'course' && coopRoom.course
                ? getCourseDefinition(coopRoom.course).shortLabel
                : null
            }
            coopTeamId={coopRoom?.teamId ?? null}
            coopTeamName={coopRoom?.teamName ?? null}
            coopTeamColor={coopRoom?.teamColor ?? null}
            courseTeams={coopRoom?.mode === 'course' ? coopRoom.teams ?? [] : []}
            firstSolvers={coopRoom?.mode === 'course' ? coopRoom.firstSolvers ?? {} : {}}
            coopWinnerTeamName={coopRoom?.winnerTeamName ?? null}
            onOpenBag={handleToggleBag}
            onToggleMute={handleToggleMute}
            onToggleFullscreen={handleToggleFullscreen}
            onToggleLandscape={handleToggleLandscape}
            onOpenCoopLobby={() => setCoopLobbyOpen(true)}
            onTogglePause={() => setPauseOpen((p) => !p)}
            onOpenMainMenu={() => {
              setPauseOpen(false);
              setBagOpen(false);
              setGateOverrideOpen(false);
              setActiveTerminal(null);
              setGameOver(false);
              setMode('inspector');
              setBuildingMode('campus');
              setCameraPreset('campus-gate');
              setAppScreen('title');
              setCameraRequestNonce((n) => n + 1);
            }}
            onCampusInteract={handleCampusInteract}
            onReviveTeammate={handleReviveTeammate}
            onDismissNote={() => setActiveNote(null)}
            onInteract={handleInteract}
            onToggleHide={handleToggleHide}
            onToggleFlashlight={handleToggleFlashlight}
            onExitWalkMode={() => {
              setActiveHidingSpot(null);
              setWalkedInSpot(null);
              setPauseOpen(false);
              setBagOpen(false);
              setGateOverrideOpen(false);
              setActiveTerminal(null);
              setGameOver(false);
              setMode('inspector');
              setAppScreen('inspector');
            }}
            onCloseKeypad={() => setKeypadOpen(false)}
            onSubmitCode={handleSubmitCode}
            onResetRun={handleResetRun}
          />

          {!inputFrozen && (
            <TouchControls
              touchInputRef={touchInputRef}
              flashlightOn={effectiveFlashlightOn}
              hasFlashlight={
                buildingMode !== 'campus' || collectedBagItems.has('flashlight')
              }
              canHide={Boolean(
                walkedInSpot ||
                  nearbyInteractable?.canHide
              )}
              isHiding={Boolean(activeHidingSpot)}
              hasInteractPrompt={Boolean(
                reviveTeammatePrompt ||
                  nearbyCampusPrompt ||
                  (buildingMode !== 'campus' && nearbyInteractable)
              )}
              interactLabel={
                reviveTeammatePrompt
                  ? `Revive ${reviveTeammatePrompt.name}`
                  : nearbyCampusPrompt
                    ? 'Interact [E]'
                    : 'Use [E]'
              }
              rotatedLandscape={rotatedLandscape}
              onToggleFlashlight={handleToggleFlashlight}
              onToggleHide={() => viewportRef.current?.triggerToggleHide()}
              onInteract={() => viewportRef.current?.triggerInteract()}
            />
          )}

          {showRotateOverlay && (
            <RotateLandscapeOverlay
              onRequestFullscreenLandscape={() => {
                setForcedLandscape(true);
                setRotatePromptDismissed(true);
                void requestFullscreenAndLandscape().then((res) => {
                  setIsFullscreen(res.fullscreen);
                });
              }}
              onContinuePortrait={() => setRotatePromptDismissed(true)}
            />
          )}
        </>
      )}

      {appScreen === 'playing' && bagOpen && !escaped && !gameOver && (
        <BagModal
          collectedBagItems={collectedBagItems}
          collectedClueIds={collectedClueIds}
          collectedKeyIds={collectedKeyIds}
          unlockedDoorIds={unlockedDoorIds}
          solvedChallengeIds={solvedChallengeIds}
          selectedLanguage={selectedLanguage}
          gateUnlocked={gateUnlocked}
          flashlightOn={effectiveFlashlightOn}
          playerPos={bagPlayerPos}
          onToggleFlashlight={handleToggleFlashlight}
          onClose={() => setBagOpen(false)}
        />
      )}

      {appScreen === 'playing' && activeTerminal && !escaped && !gameOver && (
        <QuizTerminalModal
          challenge={activeTerminal}
          course={selectedCourse}
          language={selectedLanguage}
          initialCode={initialTerminalCode}
          alreadySolved={solvedChallengeIds.has(activeTerminal.id)}
          firstSolver={
            coopRoom?.mode === 'course'
              ? coopRoom.firstSolvers?.[activeTerminal.id] ?? null
              : null
          }
          onSelectLanguage={setSelectedLanguage}
          onCodeChange={(nextCode) =>
            setCodeDrafts((prev) => ({
              ...prev,
              [activeDraftKey]: nextCode,
            }))
          }
          onChallengeSolved={handleChallengeSolved}
          onWrongSubmit={handleWrongTerminalSubmit}
          onHintUsed={handleHintUsed}
          onClose={() => setActiveTerminal(null)}
        />
      )}

      {appScreen === 'playing' && gateOverrideOpen && !escaped && (
        <GateOverrideModal
          hasMasterKey={collectedKeyIds.has('key-main-gate')}
          solvedChallengeIds={solvedChallengeIds}
          onOverrideSuccess={handleGateOverrideSuccess}
          onOverrideFail={handleWrongTerminalSubmit}
          onClose={() => setGateOverrideOpen(false)}
        />
      )}

      {coopLobbyOpen && (
        <CoopLobbyModal
          room={coopRoom}
          playerId={coopPlayerId}
          selectedLanguage={selectedLanguage}
          courseDirectory={courseDirectory}
          error={coopError}
          busy={coopBusy}
          onRefreshCourses={handleRefreshCourses}
          onJoinCourseTeam={handleJoinCourseTeam}
          onSwitchCourseTeam={handleSwitchCourseTeam}
          onCreateRoom={handleCreateCoopRoom}
          onJoinRoom={handleJoinCoopRoom}
          onLeaveRoom={handleLeaveCoopRoom}
          onStartCoopGame={handleStartCoopGame}
          onClose={() => setCoopLobbyOpen(false)}
        />
      )}

      <JumpscareOverlay active={jumpscareActive} />
    </main>
  );
}
