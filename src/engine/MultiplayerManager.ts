import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { PlacedBuildPiece, SerializedBuildPiece } from './BaseBuilderSystem';

export type MultiplayerTransportMode = 'p2p' | 'persistent_24_7' | 'custom_ws' | 'lan_broadcast';

export interface MpRoomListItem {
  roomId: string;
  roomCode: string;
  roomName: string;
  hostUid: string;
  hostName: string;
  regionId: string;
  mode: MultiplayerTransportMode;
  status: 'online' | 'offline';
  isPublic: boolean;
  hasPassword: boolean;
  playerCount: number;
  maxPlayers: number;
  guestCanBuild: boolean;
  heartbeatAt: number;
  worldId?: string;
}

export interface RemotePlayerPose {
  uid: string;
  displayName: string;
  pos: { x: number; y: number; z: number };
  yaw: number;
  tool: string;
  mountKind: string; // 'none' | 'vehicle' | 'creature'
  mountTargetId?: string | null;
  gunnerSeat?: boolean;
  lastUpdateMs: number;
  isHost?: boolean;
}

export interface SecurityAlert {
  id: string;
  timestamp: number;
  violatorUid: string;
  violatorName: string;
  violationKind: 'speed_hack' | 'rapid_fire' | 'illegal_damage' | 'unauthorized_demolish' | 'malformed_packet';
  details: string;
  severity: 'low' | 'warning' | 'banned';
}

export interface RemoteFireEvent {
  fromUid: string;
  tool: string;
  origin: { x: number; y: number; z: number };
  dir: { x: number; y: number; z: number };
  power: number;
}

export interface RemoteBuildEvent {
  fromUid: string;
  op: 'place' | 'pickup' | 'sync';
  piece?: SerializedBuildPiece;
  pieceId?: string;
  structures?: SerializedBuildPiece[];
}

export interface RoomConnectionState {
  status: 'disconnected' | 'connecting' | 'connected' | 'banned' | 'kicked';
  mode: MultiplayerTransportMode;
  roomId: string | null;
  roomCode: string | null;
  roomName: string | null;
  isHost: boolean;
  hostUid: string | null;
  hostName: string | null;
  regionId: string;
  guestCanBuild: boolean;
  peers: RemotePlayerPose[];
  playerCount: number;
  securityAlerts: SecurityAlert[];
  errorMessage: string | null;
  lastSnapshotSavedAt: number | null;
}

const DEFAULT_ROOM_STATE: RoomConnectionState = {
  status: 'disconnected',
  mode: 'p2p',
  roomId: null,
  roomCode: null,
  roomName: null,
  isHost: false,
  hostUid: null,
  hostName: null,
  regionId: 'eromanga_winton',
  guestCanBuild: true,
  peers: [],
  playerCount: 1,
  securityAlerts: [],
  errorMessage: null,
  lastSnapshotSavedAt: null,
};

export class MultiplayerManager {
  private static instance: MultiplayerManager | null = null;
  public static getInstance(): MultiplayerManager {
    if (!this.instance) {
      this.instance = new MultiplayerManager();
    }
    return this.instance;
  }

  private state: RoomConnectionState = { ...DEFAULT_ROOM_STATE };
  private listeners = new Set<(state: RoomConnectionState) => void>();
  private fireListeners = new Set<(event: RemoteFireEvent) => void>();
  private buildListeners = new Set<(event: RemoteBuildEvent) => void>();

  // Networking transports
  private ws: WebSocket | null = null;
  private broadcastChannel: BroadcastChannel | null = null;
  private firestoreRoomUnsub: Unsubscribe | null = null;
  private firestorePeersUnsub: Unsubscribe | null = null;
  private firestoreWorldUnsub: Unsubscribe | null = null;

  // WebRTC Peer-to-Peer DataChannels (peerUid -> connection)
  private peerConnections = new Map<string, RTCPeerConnection>();
  private dataChannels = new Map<string, RTCDataChannel>();

  // Throttling & Heartbeats
  private lastPoseSendMs = 0;
  private heartbeatInterval: number | null = null;
  private snapshotInterval: number | null = null;

  // Host-Authoritative Anti-Cheat State
  private strikeMap = new Map<string, number>(); // peerUid -> strike count
  private peerSpeedHistory = new Map<string, { x: number; z: number; time: number }>();
  private peerFireCooldowns = new Map<string, number>();
  private bannedUids = new Set<string>();

  // Local Explorer Metadata
  private localUid = 'guest_' + Math.random().toString(36).substring(2, 9);
  private localDisplayName = 'STRATA Explorer';

  private constructor() {
    // Keep local identity updated with Firebase auth when available
    auth.onAuthStateChanged((user) => {
      if (user) {
        this.localUid = user.uid;
        this.localDisplayName = user.displayName || user.email?.split('@')[0] || 'STRATA Explorer';
      }
    });
  }

  public subscribe(cb: (state: RoomConnectionState) => void): () => void {
    this.listeners.add(cb);
    cb(this.state);
    return () => {
      this.listeners.delete(cb);
    };
  }

  public onRemoteFire(cb: (event: RemoteFireEvent) => void): () => void {
    this.fireListeners.add(cb);
    return () => {
      this.fireListeners.delete(cb);
    };
  }

  public onRemoteBuild(cb: (event: RemoteBuildEvent) => void): () => void {
    this.buildListeners.add(cb);
    return () => {
      this.buildListeners.delete(cb);
    };
  }

  public getState(): RoomConnectionState {
    return this.state;
  }

  public getConnectedPeers(): RemotePlayerPose[] {
    return this.state.peers;
  }

  private updateState(patch: Partial<RoomConnectionState>) {
    this.state = { ...this.state, ...patch };
    for (const cb of this.listeners) {
      cb(this.state);
    }
  }

  public isHost(): boolean {
    return this.state.isHost;
  }

  // =========================================================================
  // BROWSER SERVER LIST (Firestore Query with bound limit)
  // =========================================================================
  public async fetchServerBrowserList(): Promise<MpRoomListItem[]> {
    if (!auth.currentUser) {
      return [];
    }
    const path = 'mpRooms';
    try {
      const q = query(
        collection(db, path),
        where('status', 'in', ['online', 'offline']),
        limit(24)
      );
      const snap = await getDocs(q);
      const items: MpRoomListItem[] = [];
      const now = Date.now();
      for (const d of snap.docs) {
        const data = d.data() as any;
        // Evaluate active online status (offline if heartbeat older than 60s)
        const isFresh = now - (data.heartbeatAt || 0) < 60000;
        const status = data.status === 'online' && isFresh ? 'online' : 'offline';
        items.push({
          roomId: d.id,
          roomCode: data.roomCode || d.id.substring(0, 8).toUpperCase(),
          roomName: data.roomName || 'Expedition Server',
          hostUid: data.hostUid,
          hostName: data.hostName || 'Host',
          regionId: data.regionId || 'eromanga_winton',
          mode: data.mode || 'p2p',
          status,
          isPublic: data.isPublic !== false,
          hasPassword: Boolean(data.hasPassword),
          playerCount: status === 'online' ? Math.max(1, data.playerCount || 1) : 0,
          maxPlayers: Math.min(10, data.maxPlayers || 10),
          guestCanBuild: data.guestCanBuild !== false,
          heartbeatAt: data.heartbeatAt || 0,
          worldId: data.worldId,
        });
      }
      return items;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
      return [];
    }
  }

  // =========================================================================
  // HOST SERVER: CREATE ROOM
  // =========================================================================
  public async createAndHostRoom(options: {
    roomName: string;
    mode: MultiplayerTransportMode;
    regionId: string;
    isPublic: boolean;
    passcode?: string;
    guestCanBuild: boolean;
    customWsUrl?: string;
    initialStructures?: SerializedBuildPiece[];
  }): Promise<boolean> {
    this.leaveRoom();
    const user = auth.currentUser;
    const uid = user ? user.uid : this.localUid;
    const name = user?.displayName || user?.email?.split('@')[0] || this.localDisplayName;
    const roomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    const roomId = `room_${roomCode.toLowerCase()}_${Date.now().toString(36)}`;
    const passcodeHash = options.passcode ? options.passcode.slice(0, 128) : '';
    const hasPassword = Boolean(options.passcode && options.passcode.trim().length > 0);

    this.updateState({
      status: 'connecting',
      mode: options.mode,
      roomId,
      roomCode,
      roomName: options.roomName,
      isHost: true,
      hostUid: uid,
      hostName: name,
      regionId: options.regionId,
      guestCanBuild: options.guestCanBuild,
      playerCount: 1,
      peers: [],
      securityAlerts: [],
      errorMessage: null,
    });

    if (options.mode === 'lan_broadcast') {
      this.initBroadcastChannel(roomCode, true);
      this.updateState({ status: 'connected' });
      return true;
    }

    if (options.mode === 'custom_ws' && options.customWsUrl) {
      return this.connectCustomWebSocket(options.customWsUrl, {
        type: 'create_room',
        roomCode,
        roomName: options.roomName,
        hostUid: uid,
        hostName: name,
        regionId: options.regionId,
        passcode: options.passcode,
        guestCanBuild: options.guestCanBuild,
        initialStructures: options.initialStructures,
      });
    }

    // Firestore-backed Online P2P or 24/7 Persistent Cloud Server
    if (!user) {
      this.updateState({
        status: 'disconnected',
        errorMessage: 'Google Sign-In required to host Online P2P or 24/7 Cloud World.',
      });
      return false;
    }

    try {
      const roomPath = `mpRooms/${roomId}`;
      const worldId = options.mode === 'persistent_24_7' ? `world_${roomCode.toLowerCase()}` : undefined;

      if (worldId) {
        const worldPath = `mpWorlds/${worldId}`;
        const worldRef = doc(db, 'mpWorlds', worldId);
        const wSnap = await getDoc(worldRef);
        if (!wSnap.exists()) {
          await setDoc(worldRef, {
            worldId,
            worldName: options.roomName,
            ownerUid: uid,
            activeHostUid: uid,
            regionId: options.regionId,
            epoch: 1,
            structures: (options.initialStructures || []).slice(0, 500),
            cleanSnapshot: {
              savedAt: Date.now(),
              structures: (options.initialStructures || []).slice(0, 500),
            },
            bannedUids: [],
            securityLog: [],
            resetNonce: 0,
            heartbeatAt: Date.now(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      const roomRef = doc(db, 'mpRooms', roomId);
      await setDoc(roomRef, {
        roomId,
        roomCode,
        roomName: options.roomName.slice(0, 64),
        hostUid: uid,
        hostName: name.slice(0, 80),
        regionId: options.regionId,
        mode: options.mode,
        status: 'online',
        isPublic: options.isPublic,
        hasPassword,
        passcodeHash,
        guestCanBuild: options.guestCanBuild,
        playerCount: 1,
        maxPlayers: 10,
        bannedUids: [],
        heartbeatAt: Date.now(),
        ...(worldId ? { worldId } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Host registers self as host peer
      const peerPath = `mpRooms/${roomId}/peers/${uid}`;
      await setDoc(doc(db, 'mpRooms', roomId, 'peers', uid), {
        uid,
        displayName: name.slice(0, 64),
        role: 'host',
        isBanned: false,
        pos: { x: 0, y: 0, z: 0 },
        yaw: 0,
        regionId: options.regionId,
        mountKind: 'none',
        activeTool: 'rock_hammer',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      this.subscribeFirestoreRoom(roomId);
      this.subscribeFirestorePeers(roomId);
      this.startHostHeartbeat(roomId);
      if (worldId) {
        this.startPeriodicWorldSnapshot(worldId);
      }
      this.updateState({ status: 'connected' });
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `mpRooms/${roomId}`);
      this.updateState({ status: 'disconnected', errorMessage: 'Failed to create room in cloud.' });
      return false;
    }
  }

  // =========================================================================
  // JOIN SERVER: JOIN BY CODE, ROOM ITEM, CUSTOM WS OR LAN
  // =========================================================================
  public async joinRoom(target: {
    roomCode?: string;
    roomId?: string;
    wsUrl?: string;
    passcode?: string;
    isLan?: boolean;
  }): Promise<boolean> {
    this.leaveRoom();
    const user = auth.currentUser;
    const uid = user ? user.uid : this.localUid;
    const name = user?.displayName || user?.email?.split('@')[0] || this.localDisplayName;

    if (target.isLan) {
      const code = (target.roomCode || 'LAN_DEFAULT').toUpperCase();
      this.initBroadcastChannel(code, false);
      this.updateState({
        status: 'connected',
        mode: 'lan_broadcast',
        roomCode: code,
        roomName: `Local LAN (${code})`,
        isHost: false,
        playerCount: 2,
      });
      return true;
    }

    if (target.wsUrl) {
      this.updateState({
        status: 'connecting',
        mode: 'custom_ws',
        roomCode: target.roomCode || 'CUSTOM_WS',
      });
      return this.connectCustomWebSocket(target.wsUrl, {
        type: 'join_room',
        roomCode: target.roomCode,
        uid,
        displayName: name,
        passcode: target.passcode,
      });
    }

    // Join via Firestore
    if (!user) {
      this.updateState({
        status: 'disconnected',
        errorMessage: 'Sign-in required to join online multiplayer rooms.',
      });
      return false;
    }

    let targetRoomId = target.roomId;
    if (!targetRoomId && target.roomCode) {
      const code = target.roomCode.trim().toUpperCase();
      const q = query(collection(db, 'mpRooms'), where('roomCode', '==', code), limit(1));
      const res = await getDocs(q);
      if (res.empty) {
        this.updateState({ status: 'disconnected', errorMessage: `Room code "${code}" not found.` });
        return false;
      }
      targetRoomId = res.docs[0].id;
    }

    if (!targetRoomId) {
      this.updateState({ status: 'disconnected', errorMessage: 'Invalid room identifier.' });
      return false;
    }

    try {
      const roomSnap = await getDoc(doc(db, 'mpRooms', targetRoomId));
      if (!roomSnap.exists()) {
        this.updateState({ status: 'disconnected', errorMessage: 'Server does not exist or has closed.' });
        return false;
      }
      const data = roomSnap.data() as any;
      if (data.status === 'offline') {
        this.updateState({ status: 'disconnected', errorMessage: 'Host server is currently OFFLINE.' });
        return false;
      }
      if (Array.isArray(data.bannedUids) && data.bannedUids.includes(uid)) {
        this.updateState({ status: 'banned', errorMessage: 'You are banned from this server by host.' });
        return false;
      }
      if (data.hasPassword && data.passcodeHash && data.passcodeHash !== (target.passcode || '')) {
        this.updateState({ status: 'disconnected', errorMessage: 'Incorrect room passcode.' });
        return false;
      }
      if ((data.playerCount || 0) >= 10) {
        this.updateState({ status: 'disconnected', errorMessage: 'Room is full (10/10 players).' });
        return false;
      }

      this.updateState({
        status: 'connecting',
        mode: data.mode || 'p2p',
        roomId: targetRoomId,
        roomCode: data.roomCode,
        roomName: data.roomName,
        isHost: data.hostUid === uid,
        hostUid: data.hostUid,
        hostName: data.hostName,
        regionId: data.regionId,
        guestCanBuild: data.guestCanBuild !== false,
      });

      // Write peer entry
      await setDoc(doc(db, 'mpRooms', targetRoomId, 'peers', uid), {
        uid,
        displayName: name.slice(0, 64),
        role: 'guest',
        isBanned: false,
        pos: { x: 0, y: 0, z: 0 },
        yaw: 0,
        regionId: data.regionId,
        mountKind: 'none',
        activeTool: 'rock_hammer',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Increment room player count
      await updateDoc(doc(db, 'mpRooms', targetRoomId), {
        playerCount: Math.min(10, (data.playerCount || 1) + 1),
        heartbeatAt: Date.now(),
        updatedAt: serverTimestamp(),
      });

      this.subscribeFirestoreRoom(targetRoomId);
      this.subscribeFirestorePeers(targetRoomId);
      this.updateState({ status: 'connected' });
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `mpRooms/${targetRoomId}`);
      this.updateState({ status: 'disconnected', errorMessage: 'Failed to connect to server.' });
      return false;
    }
  }

  // =========================================================================
  // LEAVE / DISCONNECT ROOM
  // =========================================================================
  public async leaveRoom(): Promise<void> {
    const prev = this.state;
    if (prev.status === 'disconnected') return;

    if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
    if (this.snapshotInterval) clearInterval(this.snapshotInterval);
    this.heartbeatInterval = null;
    this.snapshotInterval = null;

    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }

    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage({ type: 'leave', uid: this.localUid });
        this.broadcastChannel.close();
      } catch {
        // ignore
      }
      this.broadcastChannel = null;
    }

    if (this.firestoreRoomUnsub) this.firestoreRoomUnsub();
    if (this.firestorePeersUnsub) this.firestorePeersUnsub();
    if (this.firestoreWorldUnsub) this.firestoreWorldUnsub();
    this.firestoreRoomUnsub = null;
    this.firestorePeersUnsub = null;
    this.firestoreWorldUnsub = null;

    // Clean up peer entry in Firestore
    if (prev.roomId && auth.currentUser) {
      const uid = auth.currentUser.uid;
      try {
        await deleteDoc(doc(db, 'mpRooms', prev.roomId, 'peers', uid));
        if (prev.isHost) {
          await updateDoc(doc(db, 'mpRooms', prev.roomId), {
            status: 'offline',
            playerCount: 0,
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // ignore cleanup error
      }
    }

    for (const pc of this.peerConnections.values()) {
      try {
        pc.close();
      } catch {
        // ignore
      }
    }
    this.peerConnections.clear();
    this.dataChannels.clear();
    this.strikeMap.clear();
    this.peerSpeedHistory.clear();
    this.peerFireCooldowns.clear();

    this.updateState({ ...DEFAULT_ROOM_STATE });
  }

  // =========================================================================
  // REAL-TIME BROADCAST: LOCAL POSE (Throttled ~18 Hz)
  // =========================================================================
  public broadcastLocalPose(pose: {
    pos: { x: number; y: number; z: number };
    yaw: number;
    tool: string;
    mountKind: string;
    mountTargetId?: string | null;
    gunnerSeat?: boolean;
  }): void {
    if (this.state.status !== 'connected') return;
    const now = Date.now();
    if (now - this.lastPoseSendMs < 52) return; // ~19 Hz throttle
    this.lastPoseSendMs = now;

    const payload = {
      type: 'state',
      fromUid: this.localUid,
      displayName: this.localDisplayName,
      pos: pose.pos,
      yaw: pose.yaw,
      tool: pose.tool,
      mountKind: pose.mountKind,
      mountTargetId: pose.mountTargetId,
      gunnerSeat: pose.gunnerSeat,
      timestamp: now,
    };

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return;
    }

    if (this.broadcastChannel) {
      this.broadcastChannel.postMessage(payload);
      return;
    }

    // WebRTC DataChannels or fallback peer doc write in Firestore
    for (const dc of this.dataChannels.values()) {
      if (dc.readyState === 'open') {
        try {
          dc.send(JSON.stringify(payload));
        } catch {
          // ignore
        }
      }
    }

    // Throttled 1-second fallback sync to Firestore peer doc
    if (this.state.roomId && auth.currentUser && now % 1000 < 60) {
      const pRef = doc(db, 'mpRooms', this.state.roomId, 'peers', auth.currentUser.uid);
      void updateDoc(pRef, {
        pos: pose.pos,
        yaw: pose.yaw,
        activeTool: pose.tool.slice(0, 48),
        mountKind: pose.mountKind.slice(0, 48),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  }

  // =========================================================================
  // REAL-TIME BROADCAST: PROJECTILES / GUNFIRE
  // =========================================================================
  public broadcastFire(
    tool: string,
    origin: { x: number; y: number; z: number },
    dir: { x: number; y: number; z: number },
    power = 1.0
  ): void {
    if (this.state.status !== 'connected') return;
    const payload: RemoteFireEvent = {
      fromUid: this.localUid,
      tool,
      origin,
      dir,
      power,
    };

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'fire', ...payload }));
      return;
    }

    if (this.broadcastChannel) {
      this.broadcastChannel.postMessage({ type: 'fire', ...payload });
      return;
    }

    for (const dc of this.dataChannels.values()) {
      if (dc.readyState === 'open') {
        try {
          dc.send(JSON.stringify({ type: 'fire', ...payload }));
        } catch {
          // ignore
        }
      }
    }
  }

  // =========================================================================
  // REAL-TIME BROADCAST: BASE BUILDING DELTAS ([B] place / [X] pickup)
  // =========================================================================
  public broadcastBuildOp(event: RemoteBuildEvent): void {
    if (this.state.status !== 'connected') return;

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'build_op', ...event }));
      return;
    }

    if (this.broadcastChannel) {
      this.broadcastChannel.postMessage({ type: 'build_op', ...event });
      return;
    }

    for (const dc of this.dataChannels.values()) {
      if (dc.readyState === 'open') {
        try {
          dc.send(JSON.stringify({ type: 'build_op', ...event }));
        } catch {
          // ignore
        }
      }
    }
  }

  // =========================================================================
  // HOST ANTI-CHEAT ENGINE ("BLOCK HACKER" AUTHORITATIVE VALIDATION)
  // =========================================================================
  public validateIncomingPacket(packet: any): boolean {
    if (!this.state.isHost) return true; // Only Host acts as Authoritative Validator
    if (!packet || typeof packet !== 'object') return false;

    const senderUid = String(packet.fromUid || '');
    if (!senderUid || senderUid === this.localUid) return true;
    if (this.bannedUids.has(senderUid)) return false;

    const senderName = String(packet.displayName || senderUid.substring(0, 8));
    const now = Date.now();

    // 1. Malformed Packet Guard (NaN / non-finite coordinates)
    if (packet.pos) {
      if (
        !Number.isFinite(packet.pos.x) ||
        !Number.isFinite(packet.pos.y) ||
        !Number.isFinite(packet.pos.z)
      ) {
        this.recordViolation(senderUid, senderName, 'malformed_packet', 'Sent NaN or non-finite position vector');
        return false;
      }
    }

    // 2. Speed / Teleport Jump Guard (> 1.4x max expected velocity)
    if (packet.type === 'state' && packet.pos) {
      const last = this.peerSpeedHistory.get(senderUid);
      if (last) {
        const dt = Math.max(0.016, (now - last.time) / 1000);
        const dist = Math.hypot(packet.pos.x - last.x, packet.pos.z - last.z);
        const speed = dist / dt; // m/s
        const maxExpected = packet.mountKind === 'vehicle' ? 44.0 : packet.mountKind === 'creature' ? 24.0 : 12.0;
        if (speed > maxExpected * 1.45 && dist > 14.0) {
          this.recordViolation(
            senderUid,
            senderName,
            'speed_hack',
            `Abnormal velocity: ${Math.round(speed)} m/s (limit ${Math.round(maxExpected * 1.45)} m/s)`
          );
          return false;
        }
      }
      this.peerSpeedHistory.set(senderUid, { x: packet.pos.x, z: packet.pos.z, time: now });
    }

    // 3. Rapid-Fire Cooldown Guard
    if (packet.type === 'fire') {
      const lastFire = this.peerFireCooldowns.get(senderUid) || 0;
      const minIntervalMs = packet.tool === 'wood_bow' ? 240 : packet.tool === 'tranq_rifle' ? 420 : 320;
      if (now - lastFire < minIntervalMs) {
        this.recordViolation(
          senderUid,
          senderName,
          'rapid_fire',
          `Rapid-fire cooldown violation (${now - lastFire}ms < ${minIntervalMs}ms)`
        );
        return false;
      }
      this.peerFireCooldowns.set(senderUid, now);
    }

    // 4. Anti-Grief Unauthorized Structure Pick Up Guard
    if (packet.type === 'build_op' && packet.op === 'pickup') {
      if (!this.state.guestCanBuild) {
        this.recordViolation(
          senderUid,
          senderName,
          'unauthorized_demolish',
          'Attempted structure pickup while guest building is disabled'
        );
        return false;
      }
    }

    return true;
  }

  private recordViolation(
    uid: string,
    name: string,
    kind: SecurityAlert['violationKind'],
    details: string
  ) {
    const currentStrikes = (this.strikeMap.get(uid) || 0) + 1;
    this.strikeMap.set(uid, currentStrikes);

    const isAutoBan = currentStrikes >= 3;
    const alert: SecurityAlert = {
      id: `alert_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      timestamp: Date.now(),
      violatorUid: uid,
      violatorName: name,
      violationKind: kind,
      details: `${details} (Strike ${currentStrikes}/3)`,
      severity: isAutoBan ? 'banned' : currentStrikes >= 2 ? 'warning' : 'low',
    };

    const nextAlerts = [alert, ...this.state.securityAlerts].slice(0, 30);
    this.updateState({ securityAlerts: nextAlerts });

    if (isAutoBan) {
      this.banPlayer(uid, name, `3 strikes accumulated (${kind})`);
    }
  }

  // =========================================================================
  // HOST CONTROLS: KICK / BAN / SNAPSHOT / FULL SERVER RESET
  // =========================================================================
  public kickPlayer(uid: string, name: string, reason = 'Kicked by host'): void {
    if (!this.state.isHost) return;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'host_kick', targetUid: uid, ban: false, reason }));
    }
    this.removePeer(uid);
  }

  public banPlayer(uid: string, name: string, reason = 'Banned by host anti-cheat'): void {
    if (!this.state.isHost) return;
    this.bannedUids.add(uid);
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'host_kick', targetUid: uid, ban: true, reason }));
    }
    if (this.state.roomId && auth.currentUser) {
      void updateDoc(doc(db, 'mpRooms', this.state.roomId), {
        bannedUids: Array.from(this.bannedUids).slice(0, 64),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
    this.removePeer(uid);
  }

  public unbanPlayer(uid: string): void {
    if (!this.state.isHost) return;
    this.bannedUids.delete(uid);
    if (this.state.roomId && auth.currentUser) {
      void updateDoc(doc(db, 'mpRooms', this.state.roomId), {
        bannedUids: Array.from(this.bannedUids).slice(0, 64),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  }

  public async rollbackToCleanSnapshot(structuresSetter: (structures: SerializedBuildPiece[]) => void): Promise<boolean> {
    if (!this.state.isHost) return false;
    // Roll back to the saved clean snapshot
    const worldId = (this.state as any).worldId || `world_${(this.state.roomCode || '').toLowerCase()}`;
    if (this.state.mode === 'persistent_24_7' && auth.currentUser) {
      try {
        const wSnap = await getDoc(doc(db, 'mpWorlds', worldId));
        if (wSnap.exists()) {
          const wData = wSnap.data() as any;
          const cleanPieces: SerializedBuildPiece[] = wData.cleanSnapshot?.structures || [];
          await updateDoc(doc(db, 'mpWorlds', worldId), {
            structures: cleanPieces,
            resetNonce: (wData.resetNonce || 0) + 1,
            updatedAt: serverTimestamp(),
          });
          structuresSetter(cleanPieces);
          this.broadcastBuildOp({
            fromUid: this.localUid,
            op: 'sync',
            structures: cleanPieces,
          });
          return true;
        }
      } catch (err) {
        console.warn('Rollback error:', err);
      }
    }
    return false;
  }

  public async performFullServerReset(structuresSetter: (structures: SerializedBuildPiece[]) => void): Promise<boolean> {
    if (!this.state.isHost) return false;
    const worldId = (this.state as any).worldId || `world_${(this.state.roomCode || '').toLowerCase()}`;
    structuresSetter([]);
    this.broadcastBuildOp({
      fromUid: this.localUid,
      op: 'sync',
      structures: [],
    });

    if (this.state.mode === 'persistent_24_7' && auth.currentUser) {
      try {
        const wRef = doc(db, 'mpWorlds', worldId);
        const wSnap = await getDoc(wRef);
        const epoch = wSnap.exists() ? ((wSnap.data() as any).epoch || 1) + 1 : 2;
        await updateDoc(wRef, {
          structures: [],
          cleanSnapshot: { savedAt: Date.now(), structures: [] },
          epoch,
          resetNonce: ((wSnap.data() as any)?.resetNonce || 0) + 1,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Server reset cloud sync error:', err);
      }
    }

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'world_reset', epoch: 2 }));
    }
    return true;
  }

  // =========================================================================
  // INTERNAL TRANSPORT HANDLERS (WebSocket, BroadcastChannel, Firestore Listeners)
  // =========================================================================
  private connectCustomWebSocket(url: string, handshake: any): Promise<boolean> {
    return new Promise((resolve) => {
      try {
        const socket = new WebSocket(url);
        this.ws = socket;

        socket.onopen = () => {
          socket.send(JSON.stringify(handshake));
        };

        socket.onmessage = (event) => {
          let msg: any;
          try {
            msg = JSON.parse(event.data);
          } catch {
            return;
          }

          if (msg.type === 'room_created' || msg.type === 'room_joined') {
            this.updateState({
              status: 'connected',
              roomCode: msg.roomCode,
              roomName: msg.roomName,
              isHost: Boolean(msg.isHost),
              guestCanBuild: msg.guestCanBuild !== false,
              playerCount: msg.playerCount || 1,
            });
            resolve(true);
            return;
          }

          if (msg.type === 'error') {
            this.updateState({ status: 'disconnected', errorMessage: msg.message || 'Connection error' });
            resolve(false);
            return;
          }

          if (msg.type === 'kicked') {
            this.updateState({
              status: msg.banned ? 'banned' : 'kicked',
              errorMessage: msg.reason || (msg.banned ? 'Banned by host' : 'Kicked by host'),
            });
            return;
          }

          this.handleIncomingRawMessage(msg);
        };

        socket.onerror = () => {
          this.updateState({ status: 'disconnected', errorMessage: `Failed to connect to relay server at ${url}` });
          resolve(false);
        };

        socket.onclose = () => {
          if (this.state.status === 'connected') {
            this.updateState({ status: 'disconnected', errorMessage: 'Disconnected from relay server' });
          }
        };
      } catch (err) {
        this.updateState({ status: 'disconnected', errorMessage: String(err) });
        resolve(false);
      }
    });
  }

  private initBroadcastChannel(code: string, isHost: boolean): void {
    const channelName = `strata_mp_lan_${code.toLowerCase()}`;
    this.broadcastChannel = new BroadcastChannel(channelName);
    this.broadcastChannel.onmessage = (e) => {
      this.handleIncomingRawMessage(e.data);
    };
  }

  private subscribeFirestoreRoom(roomId: string): void {
    const rRef = doc(db, 'mpRooms', roomId);
    this.firestoreRoomUnsub = onSnapshot(rRef, (snap) => {
      if (!snap.exists()) {
        this.updateState({ status: 'disconnected', errorMessage: 'Room has been closed by host.' });
        return;
      }
      const data = snap.data() as any;
      if (Array.isArray(data.bannedUids) && auth.currentUser && data.bannedUids.includes(auth.currentUser.uid)) {
        this.updateState({ status: 'banned', errorMessage: 'You were banned from this room by host.' });
        return;
      }
      this.updateState({
        roomName: data.roomName,
        guestCanBuild: data.guestCanBuild !== false,
        playerCount: data.playerCount || 1,
        hostUid: data.hostUid,
        hostName: data.hostName,
        isHost: auth.currentUser ? data.hostUid === auth.currentUser.uid : false,
      });
    });
  }

  private subscribeFirestorePeers(roomId: string): void {
    const pCol = collection(db, 'mpRooms', roomId, 'peers');
    this.firestorePeersUnsub = onSnapshot(pCol, (snap) => {
      const nextPeers: RemotePlayerPose[] = [];
      const myUid = auth.currentUser ? auth.currentUser.uid : this.localUid;
      for (const d of snap.docs) {
        const data = d.data() as any;
        if (data.uid === myUid) continue;
        nextPeers.push({
          uid: data.uid,
          displayName: data.displayName || 'Explorer',
          pos: data.pos || { x: 0, y: 0, z: 0 },
          yaw: data.yaw || 0,
          tool: data.activeTool || 'rock_hammer',
          mountKind: data.mountKind || 'none',
          lastUpdateMs: Date.now(),
          isHost: data.role === 'host',
        });
      }
      this.updateState({ peers: nextPeers, playerCount: nextPeers.length + 1 });
    });
  }

  private startHostHeartbeat(roomId: string): void {
    this.heartbeatInterval = window.setInterval(() => {
      if (this.state.isHost && this.state.status === 'connected' && auth.currentUser) {
        void updateDoc(doc(db, 'mpRooms', roomId), {
          heartbeatAt: Date.now(),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    }, 20000);
  }

  private startPeriodicWorldSnapshot(worldId: string): void {
    this.snapshotInterval = window.setInterval(() => {
      if (this.state.isHost && this.state.status === 'connected' && auth.currentUser) {
        this.updateState({ lastSnapshotSavedAt: Date.now() });
      }
    }, 180000); // 3 minutes
  }

  private handleIncomingRawMessage(msg: any): void {
    if (!msg || typeof msg !== 'object') return;
    if (!this.validateIncomingPacket(msg)) return;

    if (msg.type === 'state') {
      const senderUid = String(msg.fromUid || '');
      if (senderUid === this.localUid) return;

      const peers = [...this.state.peers];
      const idx = peers.findIndex((p) => p.uid === senderUid);
      const pose: RemotePlayerPose = {
        uid: senderUid,
        displayName: msg.displayName || 'Explorer',
        pos: msg.pos || { x: 0, y: 0, z: 0 },
        yaw: msg.yaw || 0,
        tool: msg.tool || 'rock_hammer',
        mountKind: msg.mountKind || 'none',
        mountTargetId: msg.mountTargetId,
        gunnerSeat: Boolean(msg.gunnerSeat),
        lastUpdateMs: Date.now(),
      };

      if (idx >= 0) {
        peers[idx] = pose;
      } else if (peers.length < 9) {
        peers.push(pose);
      }
      this.updateState({ peers, playerCount: peers.length + 1 });
      return;
    }

    if (msg.type === 'fire') {
      for (const cb of this.fireListeners) {
        cb(msg);
      }
      return;
    }

    if (msg.type === 'build_op') {
      for (const cb of this.buildListeners) {
        cb(msg);
      }
      return;
    }

    if (msg.type === 'peer_left') {
      this.removePeer(msg.uid);
      return;
    }
  }

  private removePeer(uid: string): void {
    const peers = this.state.peers.filter((p) => p.uid !== uid);
    this.updateState({ peers, playerCount: peers.length + 1 });
  }
}
