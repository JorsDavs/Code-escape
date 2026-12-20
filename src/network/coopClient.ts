import type {
  CoopClientMessage,
  CoopMonsterSnapshot,
  CoopPlayerState,
  CoopRoomSnapshot,
  CoopServerMessage,
  CourseDirectoryEntry,
} from './coopProtocol';

export interface CoopEventHandlers {
  onCourseDirectory?: (courses: CourseDirectoryEntry[]) => void;
  onJoined?: (playerId: string, room: CoopRoomSnapshot) => void;
  onRoomUpdated?: (room: CoopRoomSnapshot) => void;
  onGameStarted?: (room: CoopRoomSnapshot) => void;
  onPlayerPosed?: (player: CoopPlayerState) => void;
  onPlayerRevived?: (targetPlayerId: string, reviverName: string) => void;
  onFirstSolved?: (challengeId: string, teamId: string, teamName: string, teamColor: string) => void;
  onTeamWon?: (teamId: string, teamName: string, teamColor: string) => void;
  onMonsterSynced?: (monster: CoopMonsterSnapshot) => void;
  onMonsterNoise?: (x: number, z: number, severity: 'soft' | 'loud') => void;
  onError?: (message: string) => void;
  onConnectionChange?: (connected: boolean) => void;
}

export class CoopClient {
  private ws: WebSocket | null = null;
  private handlers: CoopEventHandlers = {};
  private lastPoseSentMs = 0;
  private lastMonsterSentMs = 0;
  private playerId: string | null = null;
  private roomCode: string | null = null;
  private pendingMessages: CoopClientMessage[] = [];

  setHandlers(handlers: CoopEventHandlers): void {
    this.handlers = handlers;
  }

  getPlayerId(): string | null {
    return this.playerId;
  }

  getRoomCode(): string | null {
    return this.roomCode;
  }

  isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  connect(): Promise<void> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return Promise.resolve();
    }
    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
      return new Promise((resolve, reject) => {
        const ws = this.ws!;
        const onOpen = () => {
          cleanup();
          resolve();
        };
        const onErr = () => {
          cleanup();
          reject(new Error('Could not connect to co-op server.'));
        };
        const cleanup = () => {
          ws.removeEventListener('open', onOpen);
          ws.removeEventListener('error', onErr);
        };
        ws.addEventListener('open', onOpen);
        ws.addEventListener('error', onErr);
      });
    }

    return new Promise((resolve, reject) => {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws`;
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.addEventListener('open', () => {
        this.handlers.onConnectionChange?.(true);
        while (this.pendingMessages.length > 0 && ws.readyState === WebSocket.OPEN) {
          const msg = this.pendingMessages.shift()!;
          ws.send(JSON.stringify(msg));
        }
        resolve();
      });

      ws.addEventListener('message', (ev) => {
        try {
          const data = JSON.parse(String(ev.data)) as CoopServerMessage;
          if (!data || typeof data.type !== 'string') return;
          if (data.type === 'course:directory') {
            this.handlers.onCourseDirectory?.(data.courses);
          } else if (data.type === 'room:joined') {
            this.playerId = data.playerId;
            this.roomCode = data.room.code;
            this.handlers.onJoined?.(data.playerId, data.room);
          } else if (data.type === 'room:updated') {
            this.handlers.onRoomUpdated?.(data.room);
          } else if (data.type === 'game:started') {
            this.handlers.onGameStarted?.(data.room);
          } else if (data.type === 'player:posed') {
            this.handlers.onPlayerPosed?.(data.player);
          } else if (data.type === 'player:revived') {
            this.handlers.onPlayerRevived?.(data.targetPlayerId, data.reviverName);
          } else if (data.type === 'challenge:first-solved') {
            this.handlers.onFirstSolved?.(
              data.challengeId,
              data.teamId,
              data.teamName,
              data.teamColor
            );
          } else if (data.type === 'team:won') {
            this.handlers.onTeamWon?.(data.teamId, data.teamName, data.teamColor);
          } else if (data.type === 'monster:synced') {
            this.handlers.onMonsterSynced?.(data.monster);
          } else if (data.type === 'monster:noise') {
            this.handlers.onMonsterNoise?.(data.x, data.z, data.severity);
          } else if (data.type === 'room:error') {
            this.handlers.onError?.(data.message);
          }
        } catch {
          // ignore malformed messages
        }
      });

      ws.addEventListener('close', () => {
        this.handlers.onConnectionChange?.(false);
        this.ws = null;
      });

      ws.addEventListener('error', () => {
        this.handlers.onConnectionChange?.(false);
        reject(new Error('Could not reach co-op server.'));
      });
    });
  }

  send(msg: CoopClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
      if (this.pendingMessages.length < 24) {
        this.pendingMessages.push(msg);
      }
    }
  }

  sendPoseThrottled(pose: Omit<Extract<CoopClientMessage, { type: 'player:pose' }>, 'type'>): void {
    if (!this.roomCode || !this.isConnected()) return;
    const now = performance.now();
    if (now - this.lastPoseSentMs < 85) return;
    this.lastPoseSentMs = now;
    this.send({ type: 'player:pose', ...pose });
  }

  sendMonsterThrottled(monster: CoopMonsterSnapshot): void {
    if (!this.roomCode || !this.isConnected()) return;
    const now = performance.now();
    if (now - this.lastMonsterSentMs < 110) return;
    this.lastMonsterSentMs = now;
    this.send({ type: 'monster:sync', monster });
  }

  leaveRoom(): void {
    if (this.roomCode && this.isConnected()) {
      this.send({ type: 'room:leave' });
    }
    this.roomCode = null;
    this.playerId = null;
  }

  disconnect(): void {
    this.leaveRoom();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.pendingMessages = [];
  }
}

export const coopClient = new CoopClient();
