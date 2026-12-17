import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Globe,
  Lock,
  Radio,
  RefreshCw,
  RotateCcw,
  Server,
  Shield,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserX,
  Users,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import {
  MpRoomListItem,
  MultiplayerManager,
  MultiplayerTransportMode,
  RoomConnectionState,
  SecurityAlert,
} from '../engine/MultiplayerManager';
import { ExpeditionRegionId } from '../types/paleo';
import { getEraWorldSpec, normalizeExpeditionRegionId } from '../engine/EraWorldRegistry';
import { SerializedBuildPiece } from '../engine/BaseBuilderSystem';

interface MultiplayerModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeRegion: ExpeditionRegionId;
  onStartMultiplayerSession?: (mode: MultiplayerTransportMode, regionId: ExpeditionRegionId) => void;
  onSyncWorldStructures?: (structures: SerializedBuildPiece[]) => void;
  getPlacedStructuresSnapshot?: () => SerializedBuildPiece[];
}

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  isOpen,
  onClose,
  activeRegion,
  onStartMultiplayerSession,
  onSyncWorldStructures,
  getPlacedStructuresSnapshot,
}) => {
  const mp = MultiplayerManager.getInstance();
  const [activeTab, setActiveTab] = useState<'browser' | 'host' | 'direct' | 'security'>('browser');
  const [roomState, setRoomState] = useState<RoomConnectionState>(() => mp.getState());
  const [serverList, setServerList] = useState<MpRoomListItem[]>([]);
  const [isLoadingServers, setIsLoadingServers] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Host form inputs
  const [hostRoomName, setHostRoomName] = useState('STRATA Expedition Outpost');
  const [hostMode, setHostMode] = useState<MultiplayerTransportMode>('persistent_24_7');
  const [hostIsPublic, setHostIsPublic] = useState(true);
  const [hostPasscode, setHostPasscode] = useState('');
  const [hostGuestCanBuild, setHostGuestCanBuild] = useState(true);
  const [hostCustomWsUrl, setHostCustomWsUrl] = useState('ws://127.0.0.1:3001');

  // Join form inputs
  const [joinCode, setJoinCode] = useState('');
  const [joinPasscode, setJoinPasscode] = useState('');
  const [joinWsUrl, setJoinWsUrl] = useState('ws://127.0.0.1:3001');
  const [joinLanRoom, setJoinLanRoom] = useState('LAN_EXPEDITION');
  const [directMode, setDirectMode] = useState<'code' | 'ws' | 'lan'>('code');

  const [busyAction, setBusyAction] = useState(false);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  useEffect(() => {
    return mp.subscribe((next) => {
      setRoomState(next);
      if (next.status === 'connected' && activeTab !== 'security') {
        setActiveTab('security');
      }
    });
  }, [mp, activeTab]);

  const loadServers = async () => {
    setIsLoadingServers(true);
    try {
      const list = await mp.fetchServerBrowserList();
      setServerList(list);
    } catch {
      // ignore
    } finally {
      setIsLoadingServers(false);
    }
  };

  useEffect(() => {
    if (isOpen && activeTab === 'browser') {
      void loadServers();
    }
  }, [isOpen, activeTab]);

  if (!isOpen) return null;

  const currentSpec = getEraWorldSpec(normalizeExpeditionRegionId(activeRegion));

  const handleCreateHost = async () => {
    setBusyAction(true);
    setActionFeedback(null);
    try {
      const currentStructures = getPlacedStructuresSnapshot ? getPlacedStructuresSnapshot() : [];
      const ok = await mp.createAndHostRoom({
        roomName: hostRoomName.trim() || 'Expedition Server',
        mode: hostMode,
        regionId: activeRegion,
        isPublic: hostIsPublic,
        passcode: hostPasscode.trim() || undefined,
        guestCanBuild: hostGuestCanBuild,
        customWsUrl: hostMode === 'custom_ws' ? hostCustomWsUrl.trim() : undefined,
        initialStructures: currentStructures,
      });
      if (ok) {
        setActionFeedback('Server created! Authoritative anti-cheat active.');
        onStartMultiplayerSession?.(hostMode, activeRegion);
        setActiveTab('security');
      } else {
        setActionFeedback(mp.getState().errorMessage || 'Failed to create room.');
      }
    } finally {
      setBusyAction(false);
    }
  };

  const handleJoinByItem = async (item: MpRoomListItem) => {
    if (item.status === 'offline') {
      setActionFeedback('Cannot join: Host server is currently OFFLINE.');
      return;
    }
    setBusyAction(true);
    setActionFeedback(null);
    try {
      const ok = await mp.joinRoom({
        roomId: item.roomId,
        roomCode: item.roomCode,
        passcode: hostPasscode.trim() || undefined,
      });
      if (ok) {
        onStartMultiplayerSession?.(item.mode, item.regionId as ExpeditionRegionId);
        setActiveTab('security');
      } else {
        setActionFeedback(mp.getState().errorMessage || 'Failed to join server.');
      }
    } finally {
      setBusyAction(false);
    }
  };

  const handleDirectConnect = async () => {
    setBusyAction(true);
    setActionFeedback(null);
    try {
      if (directMode === 'lan') {
        const ok = await mp.joinRoom({
          isLan: true,
          roomCode: joinLanRoom.trim() || 'LAN_EXPEDITION',
        });
        if (ok) {
          onStartMultiplayerSession?.('lan_broadcast', activeRegion);
          setActiveTab('security');
        }
      } else if (directMode === 'ws') {
        const ok = await mp.joinRoom({
          wsUrl: joinWsUrl.trim(),
          roomCode: joinCode.trim() || undefined,
          passcode: joinPasscode.trim() || undefined,
        });
        if (ok) {
          onStartMultiplayerSession?.('custom_ws', activeRegion);
          setActiveTab('security');
        } else {
          setActionFeedback(mp.getState().errorMessage || 'Failed to connect to relay.');
        }
      } else {
        const ok = await mp.joinRoom({
          roomCode: joinCode.trim().toUpperCase(),
          passcode: joinPasscode.trim() || undefined,
        });
        if (ok) {
          const region = (mp.getState().regionId || activeRegion) as ExpeditionRegionId;
          onStartMultiplayerSession?.(mp.getState().mode, region);
          setActiveTab('security');
        } else {
          setActionFeedback(mp.getState().errorMessage || 'Failed to join room code.');
        }
      }
    } finally {
      setBusyAction(false);
    }
  };

  const handleRollbackSnapshot = async () => {
    if (!onSyncWorldStructures) return;
    setBusyAction(true);
    try {
      const ok = await mp.rollbackToCleanSnapshot(onSyncWorldStructures);
      setActionFeedback(ok ? 'Rolled back to clean pre-grief snapshot!' : 'No previous clean snapshot found.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleFullReset = async () => {
    if (!onSyncWorldStructures) return;
    setBusyAction(true);
    try {
      const ok = await mp.performFullServerReset(onSyncWorldStructures);
      setActionFeedback(ok ? 'Full server reset complete. Structures wiped for new epoch.' : 'Reset failed.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleCopyCode = () => {
    if (roomState.roomCode) {
      void navigator.clipboard.writeText(roomState.roomCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 font-['Inter'] select-none overflow-y-auto">
      <div className="w-full max-w-3xl max-h-[92vh] overflow-hidden flex flex-col bg-[#0c1014] border border-white/15 rounded-2xl shadow-2xl shadow-black/95">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 bg-gradient-to-b from-[#131a22] to-[#0c1014] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.22em] text-emerald-400 font-bold">
                STRATA MULTIPLAYER · UP TO 10 PLAYERS
              </div>
              <h2 className="font-['Cinzel'] font-black text-xl text-[#fdf0d5]">
                Expedition Lobby &amp; Anti-Cheat Server
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-stone-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-white/10 bg-[#090d11] px-4 gap-2 text-xs font-['Chakra_Petch'] uppercase tracking-wider overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('browser')}
            className={`px-4 py-3 border-b-2 font-bold cursor-pointer transition-colors flex items-center gap-2 ${
              activeTab === 'browser'
                ? 'border-emerald-400 text-emerald-300'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Server className="w-4 h-4" />
            <span>Active Server List</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('host')}
            className={`px-4 py-3 border-b-2 font-bold cursor-pointer transition-colors flex items-center gap-2 ${
              activeTab === 'host'
                ? 'border-emerald-400 text-emerald-300'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Radio className="w-4 h-4" />
            <span>Host Server</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('direct')}
            className={`px-4 py-3 border-b-2 font-bold cursor-pointer transition-colors flex items-center gap-2 ${
              activeTab === 'direct'
                ? 'border-emerald-400 text-emerald-300'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <Globe className="w-4 h-4" />
            <span>Join Code / Custom WS / LAN</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`px-4 py-3 border-b-2 font-bold cursor-pointer transition-colors flex items-center gap-2 ${
              activeTab === 'security'
                ? 'border-amber-400 text-amber-300'
                : 'border-transparent text-stone-400 hover:text-stone-200'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            <span>In-Room &amp; Host Anti-Cheat {roomState.status === 'connected' ? `(${roomState.playerCount}/10)` : ''}</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 paleo-scrollbar">
          {actionFeedback && (
            <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-amber-950/70 border border-amber-400/50 text-amber-200 text-xs font-mono flex items-center justify-between">
              <span>{actionFeedback}</span>
              <button
                type="button"
                onClick={() => setActionFeedback(null)}
                className="text-stone-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* TAB 1: SERVER BROWSER */}
          {activeTab === 'browser' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-stone-400">
                  Showing active public servers (Join is strictly enabled ONLY when host is ONLINE)
                </span>
                <button
                  type="button"
                  onClick={loadServers}
                  disabled={isLoadingServers}
                  className="px-3 py-1.5 rounded-lg bg-[#141b22] hover:bg-[#1a242d] border border-white/10 text-xs font-mono text-stone-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingServers ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>

              {serverList.length === 0 ? (
                <div className="py-12 text-center text-stone-400 font-mono text-xs flex flex-col items-center gap-2">
                  <Server className="w-8 h-8 text-stone-600" />
                  <span>No public servers online right now.</span>
                  <span className="text-stone-500">Host your own room or join via Room Code / LAN!</span>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {serverList.map((srv) => {
                    const isOnline = srv.status === 'online';
                    return (
                      <div
                        key={srv.roomId}
                        className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isOnline
                            ? 'bg-[#121820] border-white/12 hover:border-emerald-400/40'
                            : 'bg-[#101317]/60 border-white/5 opacity-70'
                        }`}
                      >
                        <div className="flex flex-col gap-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-['Chakra_Petch'] font-bold text-sm text-stone-100 truncate">
                              {srv.roomName}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded text-[9.5px] font-mono font-bold uppercase ${
                                isOnline
                                  ? 'bg-emerald-950/80 border border-emerald-400/50 text-emerald-300'
                                  : 'bg-rose-950/80 border border-rose-400/40 text-rose-300'
                              }`}
                            >
                              {isOnline ? 'ONLINE' : 'OFFLINE'}
                            </span>
                            {srv.hasPassword && (
                              <span className="text-amber-400" title="Password protected">
                                <Lock className="w-3.5 h-3.5" />
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono text-stone-400">
                            <span>Host: {srv.hostName}</span>
                            <span>·</span>
                            <span>{srv.mode === 'persistent_24_7' ? '24/7 Cloud World' : 'Online P2P'}</span>
                            <span>·</span>
                            <span>Region: {srv.regionId.replace(/_/g, ' ')}</span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right font-mono text-xs">
                            <div className="font-bold text-stone-200">{srv.playerCount}/10</div>
                            <div className="text-[10px] text-stone-500">Players</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleJoinByItem(srv)}
                            disabled={!isOnline || busyAction}
                            className={`min-h-[38px] px-4 py-2 rounded-xl font-['Chakra_Petch'] font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                              isOnline
                                ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer shadow-md'
                                : 'bg-stone-800 text-stone-500 cursor-not-allowed border border-white/5'
                            }`}
                          >
                            <Wifi className="w-3.5 h-3.5" />
                            <span>{isOnline ? 'Join Server' : 'Offline'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: HOST SERVER */}
          {activeTab === 'host' && (
            <div className="flex flex-col gap-4 max-w-xl mx-auto">
              <div>
                <label className="text-xs font-mono text-stone-300 uppercase block mb-1">
                  Server / Expedition Room Name
                </label>
                <input
                  type="text"
                  value={hostRoomName}
                  maxLength={64}
                  onChange={(e) => setHostRoomName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#141b22] border border-white/15 text-stone-100 text-xs font-mono focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-mono text-stone-300 uppercase block mb-1">
                    Hosting Mode
                  </label>
                  <select
                    value={hostMode}
                    onChange={(e) => setHostMode(e.target.value as MultiplayerTransportMode)}
                    className="w-full px-3 py-2 rounded-xl bg-[#141b22] border border-white/15 text-stone-100 text-xs font-mono focus:border-emerald-400 focus:outline-none"
                  >
                    <option value="persistent_24_7">24/7 Persistent Cloud World</option>
                    <option value="p2p">Online P2P (WebRTC)</option>
                    <option value="custom_ws">Custom Dedicated Relay (WS)</option>
                    <option value="lan_broadcast">Same-Machine LAN Broadcast</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-mono text-stone-300 uppercase block mb-1">
                    Room Passcode (Optional)
                  </label>
                  <input
                    type="password"
                    placeholder="Leave empty for open join"
                    value={hostPasscode}
                    maxLength={32}
                    onChange={(e) => setHostPasscode(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#141b22] border border-white/15 text-stone-100 text-xs font-mono focus:border-emerald-400 focus:outline-none"
                  />
                </div>
              </div>

              {hostMode === 'custom_ws' && (
                <div>
                  <label className="text-xs font-mono text-stone-300 uppercase block mb-1">
                    Relay WebSocket URL
                  </label>
                  <input
                    type="text"
                    value={hostCustomWsUrl}
                    onChange={(e) => setHostCustomWsUrl(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#141b22] border border-white/15 text-stone-100 text-xs font-mono focus:border-emerald-400 focus:outline-none"
                  />
                  <span className="text-[10px] font-mono text-stone-400 mt-1 block">
                    Run <code className="text-emerald-300">node server/strata-relay.mjs</code> on your LAN host.
                  </span>
                </div>
              )}

              <div className="flex flex-col gap-2 pt-1">
                <label className="flex items-center gap-2.5 text-xs font-mono text-stone-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hostIsPublic}
                    onChange={(e) => setHostIsPublic(e.target.checked)}
                    className="accent-emerald-400 w-4 h-4 cursor-pointer"
                  />
                  <span>Show in Active Public Server Browser</span>
                </label>

                <label className="flex items-center gap-2.5 text-xs font-mono text-stone-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hostGuestCanBuild}
                    onChange={(e) => setHostGuestCanBuild(e.target.checked)}
                    className="accent-emerald-400 w-4 h-4 cursor-pointer"
                  />
                  <span>Allow guests to place structures in [B] Build Mode</span>
                </label>
              </div>

              <div className="p-3.5 rounded-xl bg-[#101820] border border-emerald-400/30 text-xs font-mono text-stone-300 flex items-start gap-2.5">
                <Shield className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <strong className="text-emerald-300">Host-Authoritative Anti-Cheat Active:</strong> Checks speed bounds (&gt;1.4x), rapid-fire cooldowns, and anti-grief structure protection. 3 strikes triggers an automatic ban.
                </div>
              </div>

              <button
                type="button"
                onClick={handleCreateHost}
                disabled={busyAction}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:brightness-105 text-white font-['Chakra_Petch'] font-extrabold text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg cursor-pointer transition-all disabled:opacity-50"
              >
                <Radio className="w-4 h-4" />
                <span>Create &amp; Host Server (Max 10 Players)</span>
              </button>
            </div>
          )}

          {/* TAB 3: JOIN CODE / CUSTOM WS / LAN */}
          {activeTab === 'direct' && (
            <div className="flex flex-col gap-4 max-w-xl mx-auto">
              <div className="flex rounded-xl bg-[#141b22] p-1 border border-white/10 text-xs font-['Chakra_Petch'] uppercase">
                <button
                  type="button"
                  onClick={() => setDirectMode('code')}
                  className={`flex-1 py-1.5 rounded-lg text-center font-bold cursor-pointer transition-colors ${
                    directMode === 'code' ? 'bg-emerald-600 text-white' : 'text-stone-400 hover:text-white'
                  }`}
                >
                  Room Code
                </button>
                <button
                  type="button"
                  onClick={() => setDirectMode('ws')}
                  className={`flex-1 py-1.5 rounded-lg text-center font-bold cursor-pointer transition-colors ${
                    directMode === 'ws' ? 'bg-emerald-600 text-white' : 'text-stone-400 hover:text-white'
                  }`}
                >
                  Custom WebSocket
                </button>
                <button
                  type="button"
                  onClick={() => setDirectMode('lan')}
                  className={`flex-1 py-1.5 rounded-lg text-center font-bold cursor-pointer transition-colors ${
                    directMode === 'lan' ? 'bg-emerald-600 text-white' : 'text-stone-400 hover:text-white'
                  }`}
                >
                  LAN / Same-PC
                </button>
              </div>

              {directMode === 'code' && (
                <>
                  <div>
                    <label className="text-xs font-mono text-stone-300 uppercase block mb-1">
                      Enter 6-Character Room Code
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. AB49XY"
                      value={joinCode}
                      maxLength={12}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#141b22] border border-white/15 text-stone-100 text-center font-mono font-bold text-lg tracking-[0.25em] focus:border-emerald-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-mono text-stone-300 uppercase block mb-1">
                      Room Passcode (If required by host)
                    </label>
                    <input
                      type="password"
                      placeholder="Passcode"
                      value={joinPasscode}
                      onChange={(e) => setJoinPasscode(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-[#141b22] border border-white/15 text-stone-100 text-xs font-mono focus:border-emerald-400 focus:outline-none"
                    />
                  </div>
                </>
              )}

              {directMode === 'ws' && (
                <>
                  <div>
                    <label className="text-xs font-mono text-stone-300 uppercase block mb-1">
                      Dedicated Relay WebSocket URL
                    </label>
                    <input
                      type="text"
                      value={joinWsUrl}
                      onChange={(e) => setJoinWsUrl(e.target.value)}
                      placeholder="ws://192.168.1.50:3001"
                      className="w-full px-3.5 py-2 rounded-xl bg-[#141b22] border border-white/15 text-stone-100 text-xs font-mono focus:border-emerald-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-mono text-stone-300 uppercase block mb-1">
                      Room Code on Relay
                    </label>
                    <input
                      type="text"
                      value={joinCode}
                      maxLength={12}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="Room Code"
                      className="w-full px-3.5 py-2 rounded-xl bg-[#141b22] border border-white/15 text-stone-100 text-xs font-mono focus:border-emerald-400 focus:outline-none"
                    />
                  </div>
                </>
              )}

              {directMode === 'lan' && (
                <div>
                  <label className="text-xs font-mono text-stone-300 uppercase block mb-1">
                    BroadcastChannel Channel Tag (Same-PC Multitab / LAN)
                  </label>
                  <input
                    type="text"
                    value={joinLanRoom}
                    onChange={(e) => setJoinLanRoom(e.target.value.toUpperCase())}
                    className="w-full px-3.5 py-2 rounded-xl bg-[#141b22] border border-white/15 text-stone-100 text-xs font-mono focus:border-emerald-400 focus:outline-none"
                  />
                  <span className="text-[10px] font-mono text-stone-400 mt-1 block">
                    Open a second tab or window with this same tag to test dual-player synchronization on one machine.
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={handleDirectConnect}
                disabled={busyAction}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-['Chakra_Petch'] font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-50"
              >
                <Wifi className="w-4 h-4" />
                <span>Connect &amp; Enter Expedition</span>
              </button>
            </div>
          )}

          {/* TAB 4: IN-ROOM & HOST ANTI-CHEAT CONTROLS */}
          {activeTab === 'security' && (
            <div className="flex flex-col gap-4">
              {roomState.status !== 'connected' ? (
                <div className="py-10 text-center font-mono text-xs text-stone-400 flex flex-col items-center gap-2">
                  <WifiOff className="w-8 h-8 text-stone-600" />
                  <span>Not currently connected to a multiplayer room.</span>
                  <span className="text-stone-500">Pick an active server or host a new room to begin!</span>
                </div>
              ) : (
                <>
                  {/* Connected Room Card */}
                  <div className="p-4 rounded-xl bg-[#121822] border border-emerald-400/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <span className="font-['Chakra_Petch'] font-extrabold text-base text-white">
                          {roomState.roomName || 'Active Expedition'}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-400/50 text-emerald-300 text-[10px] font-mono font-bold uppercase">
                          {roomState.isHost ? 'YOU ARE HOST' : 'GUEST EXPLORER'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-mono text-stone-300">
                        <span>Code: <strong className="text-amber-300 tracking-wider">{roomState.roomCode}</strong></span>
                        {roomState.roomCode && (
                          <button
                            type="button"
                            onClick={handleCopyCode}
                            className="text-stone-400 hover:text-white p-0.5 rounded cursor-pointer"
                            title="Copy Room Code"
                          >
                            {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        )}
                        <span>·</span>
                        <span>Players: {roomState.playerCount}/10</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => mp.leaveRoom()}
                      className="px-3.5 py-2 rounded-xl bg-rose-950/80 hover:bg-rose-900 border border-rose-400/50 text-rose-200 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
                    >
                      <WifiOff className="w-3.5 h-3.5" />
                      <span>Disconnect</span>
                    </button>
                  </div>

                  {/* Connected Players Roster with Host Kick & Ban */}
                  <div>
                    <h3 className="text-xs font-mono uppercase tracking-wider text-stone-300 mb-2 font-bold flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Connected Players ({roomState.playerCount}/10)</span>
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {/* Self */}
                      <div className="p-2.5 rounded-lg bg-[#141b22] border border-white/10 flex items-center justify-between text-xs font-mono">
                        <div className="flex items-center gap-2 truncate">
                          <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span className="text-stone-200 truncate">You ({roomState.isHost ? 'Host' : 'Explorer'})</span>
                        </div>
                        <span className="text-[10px] text-emerald-400 font-bold">LOCAL</span>
                      </div>

                      {/* Remote Peers */}
                      {roomState.peers.map((peer) => (
                        <div
                          key={peer.uid}
                          className="p-2.5 rounded-lg bg-[#141b22] border border-white/10 flex items-center justify-between text-xs font-mono"
                        >
                          <div className="flex items-center gap-2 truncate">
                            <span className="w-2 h-2 rounded-full bg-emerald-400" />
                            <span className="text-stone-200 truncate">{peer.displayName}</span>
                            {peer.gunnerSeat && (
                              <span className="text-[9px] px-1 rounded bg-sky-950 text-sky-300 border border-sky-400/30">
                                Gunner
                              </span>
                            )}
                          </div>
                          {roomState.isHost && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => mp.kickPlayer(peer.uid, peer.displayName)}
                                className="px-2 py-0.5 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 text-[10px] cursor-pointer"
                                title="Kick Player"
                              >
                                Kick
                              </button>
                              <button
                                type="button"
                                onClick={() => mp.banPlayer(peer.uid, peer.displayName)}
                                className="px-2 py-0.5 rounded bg-rose-950 hover:bg-rose-900 border border-rose-400/40 text-rose-200 text-[10px] cursor-pointer"
                                title="Ban Player from Room"
                              >
                                Ban
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Host Security Alert Log */}
                  <div>
                    <h3 className="text-xs font-mono uppercase tracking-wider text-amber-300 mb-2 font-bold flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                      <span>Host Anti-Cheat Security Alerts ({roomState.securityAlerts.length})</span>
                    </h3>
                    {roomState.securityAlerts.length === 0 ? (
                      <div className="p-3 rounded-lg bg-[#11171f] border border-white/5 text-[11px] font-mono text-stone-400">
                        Zero security violations detected. All player packets clean.
                      </div>
                    ) : (
                      <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto paleo-scrollbar">
                        {roomState.securityAlerts.map((al) => (
                          <div
                            key={al.id}
                            className={`p-2 rounded-lg border text-[11px] font-mono flex items-center justify-between gap-2 ${
                              al.severity === 'banned'
                                ? 'bg-rose-950/80 border-rose-400/60 text-rose-200'
                                : 'bg-amber-950/70 border-amber-400/50 text-amber-200'
                            }`}
                          >
                            <div className="flex items-center gap-2 truncate">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                              <span className="font-bold">{al.violatorName}:</span>
                              <span className="truncate">{al.details}</span>
                            </div>
                            <span className="text-[9.5px] uppercase font-bold shrink-0">{al.severity}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Host 24/7 Cloud World Safeguards */}
                  {roomState.isHost && (
                    <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
                      <h3 className="text-xs font-mono uppercase tracking-wider text-stone-300 font-bold">
                        Host Server Rollback &amp; Reset Controls
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={handleRollbackSnapshot}
                          disabled={busyAction}
                          className="px-3.5 py-2.5 rounded-xl bg-amber-950/80 hover:bg-amber-900 border border-amber-400/50 text-amber-200 text-xs font-['Chakra_Petch'] font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Rollback to Clean Snapshot</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleFullReset}
                          disabled={busyAction}
                          className="px-3.5 py-2.5 rounded-xl bg-rose-950/80 hover:bg-rose-900 border border-rose-400/50 text-rose-200 text-xs font-['Chakra_Petch'] font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Full Fresh Server Reset</span>
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
