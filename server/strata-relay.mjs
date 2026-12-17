#!/usr/bin/env node
/**
 * STRATA Standalone Multiplayer Relay Server
 * Lightweight WebSocket & WebRTC signaling relay for LAN and Dedicated Private Hosting (Max 10 players per room).
 * Usage: node server/strata-relay.mjs
 * Port configured via STRATA_RELAY_PORT environment variable (default: 3001)
 */

import http from 'node:http';
import { WebSocketServer, WebSocket } from 'ws';

const PORT = parseInt(process.env.STRATA_RELAY_PORT || '3001', 10);
const HOST = process.env.STRATA_RELAY_HOST || '0.0.0.0';
const MAX_PLAYERS_PER_ROOM = 10;
const HEARTBEAT_INTERVAL_MS = 25000;

const rooms = new Map();

const server = http.createServer((req, res) => {
  if (req.url === '/health' || req.url === '/status') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(
      JSON.stringify({
        status: 'online',
        service: 'strata-relay',
        version: '1.2.0',
        activeRooms: rooms.size,
        totalPlayers: Array.from(rooms.values()).reduce((acc, r) => acc + r.clients.size, 0),
        timestamp: Date.now(),
      })
    );
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('STRATA Prehistoric Earth Multiplayer Relay · WebSocket Port ' + PORT);
});

const wss = new WebSocketServer({ server });

function broadcastRoomList() {
  const list = [];
  for (const [code, r] of rooms.entries()) {
    list.push({
      roomCode: code,
      roomName: r.name,
      regionId: r.regionId,
      hostName: r.hostName || 'Explorer',
      playerCount: r.clients.size,
      maxPlayers: MAX_PLAYERS_PER_ROOM,
      hasPassword: Boolean(r.passcode),
      mode: r.mode || 'persistent_24_7',
      status: 'ONLINE',
    });
  }
  const payload = JSON.stringify({ type: 'room_list', rooms: list });
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      try {
        client.send(payload);
      } catch (err) {
        console.error('[StrataRelay] Error broadcasting room list:', err);
      }
    }
  }
}

function broadcastToRoom(roomCode, payloadObj, excludeUid = null) {
  const room = rooms.get(roomCode);
  if (!room) return;
  const json = JSON.stringify(payloadObj);
  for (const [clientUid, sess] of room.clients.entries()) {
    if (clientUid !== excludeUid && sess.ws.readyState === WebSocket.OPEN) {
      try {
        sess.ws.send(json);
      } catch (err) {
        console.error('[StrataRelay] Error sending to room client:', err);
      }
    }
  }
}

wss.on('connection', (ws) => {
  const session = {
    ws,
    uid: 'client_' + Math.random().toString(36).slice(2, 9),
    displayName: 'Explorer',
    roomCode: null,
    isHost: false,
    packetCount: 0,
    lastPacketTime: Date.now(),
    isAlive: true,
  };

  ws.on('pong', () => {
    session.isAlive = true;
  });

  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(data.toString());
      session.packetCount++;
      session.lastPacketTime = Date.now();

      // Anti-cheat rate limiting check
      if (session.packetCount > 120) {
        const span = (Date.now() - session.lastPacketTime) / 1000;
        if (span < 1.0) {
          ws.send(JSON.stringify({ type: 'error', message: 'Rate limit exceeded. Slow down packets.' }));
          return;
        }
      }

      if (msg.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong' }));
        return;
      }

      if (msg.type === 'list_rooms') {
        const list = [];
        for (const [code, r] of rooms.entries()) {
          list.push({
            roomCode: code,
            roomName: r.name,
            regionId: r.regionId,
            hostName: r.hostName || 'Explorer',
            playerCount: r.clients.size,
            maxPlayers: MAX_PLAYERS_PER_ROOM,
            hasPassword: Boolean(r.passcode),
            mode: r.mode || 'persistent_24_7',
            status: 'ONLINE',
          });
        }
        ws.send(JSON.stringify({ type: 'room_list', rooms: list }));
        return;
      }

      if (msg.type === 'create_room') {
        const code = Math.random().toString(36).slice(2, 8).toUpperCase();
        const room = {
          code,
          name: msg.roomName || 'STRATA Expedition',
          hostUid: msg.uid || session.uid,
          hostName: msg.displayName || 'Explorer',
          regionId: msg.regionId || 'eromanga_winton',
          passcode: msg.passcode || null,
          guestCanBuild: msg.guestCanBuild ?? true,
          bannedUids: new Set(),
          clients: new Map(),
          createdAt: Date.now(),
          structures: Array.isArray(msg.structures) ? msg.structures : [],
          mode: msg.mode || 'persistent_24_7',
        };

        session.uid = msg.uid || session.uid;
        session.displayName = msg.displayName || 'Explorer';
        session.roomCode = code;
        session.isHost = true;

        room.clients.set(session.uid, session);
        rooms.set(code, room);

        ws.send(
          JSON.stringify({
            type: 'room_joined',
            roomCode: code,
            isHost: true,
            structures: room.structures,
          })
        );
        broadcastRoomList();
        return;
      }

      if (msg.type === 'join_room') {
        const code = (msg.roomCode || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          ws.send(JSON.stringify({ type: 'error', message: 'Room not found or offline.' }));
          return;
        }
        if (room.bannedUids.has(msg.uid)) {
          ws.send(JSON.stringify({ type: 'error', message: 'You are banned from this room.' }));
          return;
        }
        if (room.passcode && room.passcode !== msg.passcode) {
          ws.send(JSON.stringify({ type: 'error', message: 'Incorrect room password.' }));
          return;
        }
        if (room.clients.size >= MAX_PLAYERS_PER_ROOM) {
          ws.send(JSON.stringify({ type: 'error', message: 'Room is full (max 10 players).' }));
          return;
        }

        session.uid = msg.uid || session.uid;
        session.displayName = msg.displayName || 'Explorer';
        session.roomCode = code;
        session.isHost = false;

        room.clients.set(session.uid, session);

        ws.send(
          JSON.stringify({
            type: 'room_joined',
            roomCode: code,
            isHost: false,
            structures: room.structures,
          })
        );

        broadcastToRoom(
          code,
          {
            type: 'peer_joined',
            uid: session.uid,
            displayName: session.displayName,
          },
          session.uid
        );
        broadcastRoomList();
        return;
      }

      if (msg.type === 'pose_update' || msg.type === 'fire_action' || msg.type === 'build_op') {
        if (!session.roomCode) return;
        broadcastToRoom(
          session.roomCode,
          {
            ...msg,
            fromUid: session.uid,
          },
          session.uid
        );
        return;
      }

      if (msg.type === 'kick_peer' && session.roomCode) {
        const room = rooms.get(session.roomCode);
        if (room && room.hostUid === session.uid) {
          const targetSess = room.clients.get(msg.targetUid);
          if (targetSess) {
            targetSess.ws.send(JSON.stringify({ type: 'kicked', reason: msg.reason || 'Kicked by host' }));
            targetSess.ws.close();
            room.clients.delete(msg.targetUid);
            broadcastToRoom(session.roomCode, { type: 'peer_left', uid: msg.targetUid });
            broadcastRoomList();
          }
        }
        return;
      }

      if (msg.type === 'ban_peer' && session.roomCode) {
        const room = rooms.get(session.roomCode);
        if (room && room.hostUid === session.uid) {
          const targetUid = msg.targetUid;
          room.bannedUids.add(targetUid);
          const targetSess = room.clients.get(targetUid);
          if (targetSess) {
            targetSess.ws.send(JSON.stringify({ type: 'banned', reason: msg.reason || 'Banned by host' }));
            targetSess.ws.close();
            room.clients.delete(targetUid);
          }
          broadcastToRoom(session.roomCode, { type: 'peer_left', uid: targetUid });
          broadcastRoomList();
        }
        return;
      }

      if (msg.type === 'world_reset' && session.roomCode) {
        const room = rooms.get(session.roomCode);
        if (room && room.hostUid === session.uid) {
          room.structures = [];
          broadcastToRoom(session.roomCode, { type: 'world_reset' });
        }
        return;
      }
    } catch (err) {
      console.error('[StrataRelay] Failed to parse WebSocket message:', err);
    }
  });

  ws.on('close', () => {
    if (session.roomCode) {
      const room = rooms.get(session.roomCode);
      if (room) {
        room.clients.delete(session.uid);
        if (room.clients.size === 0) {
          rooms.delete(session.roomCode);
        } else if (room.hostUid === session.uid) {
          // Promote new host
          const nextClient = room.clients.values().next().value;
          if (nextClient) {
            room.hostUid = nextClient.uid;
            nextClient.isHost = true;
            nextClient.ws.send(JSON.stringify({ type: 'promoted_to_host' }));
          }
        }
        broadcastToRoom(session.roomCode, { type: 'peer_left', uid: session.uid });
        broadcastRoomList();
      }
    }
  });
});

const interval = setInterval(() => {
  for (const client of wss.clients) {
    if (client.isAlive === false) {
      return client.terminate();
    }
    client.isAlive = false;
    client.ping();
  }
}, HEARTBEAT_INTERVAL_MS);

wss.on('close', () => {
  clearInterval(interval);
});

server.listen(PORT, HOST, () => {
  console.log(`[StrataRelay] WebSocket & Signaling Relay running on http://${HOST}:${PORT}`);
});
