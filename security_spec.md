# STRATA Cloud & Multiplayer Security Specification

## 1. Data Invariants
1. Every explorer profile at `/users/{userId}` can only be read, created, or updated by the verified authenticated user matching `request.auth.uid == userId`. No blanket list or cross-user read is allowed.
2. Every cloud save slot at `/users/{userId}/cloudSaves/{slotId}` requires:
   - The authenticated verified user (`request.auth.token.email_verified == true`) matches both `{userId}` and `incoming().ownerId`.
   - Parent explorer document `/users/{userId}` exists (`exists(...)` Master Gate).
   - `{slotId}` is strictly one of `['autosave', 'slot_1', 'slot_2', 'slot_3']` and matches `incoming().slotId`.
   - `createdAt` and `updatedAt` are server timestamps (`request.time`), and `ownerId`, `slotId`, and `createdAt` remain immutable on `update`.
   - No arbitrary shadow fields (`hasOnly(...)`), no oversized strings (`size() <= max`), and bounded arrays (`gateCaptured`, `sanctuaryAnimals`).
3. Every multiplayer room at `/mpRooms/{roomId}` enforces:
   - Only verified authenticated users may create rooms with `hostUid == request.auth.uid` and `maxPlayers <= 10`.
   - `list` queries explicitly validate `resource.data.status in ['online', 'offline']`.
   - Non-hosts cannot alter `bannedUids`, `roomCode`, `isPublic`, `guestCanBuild`, or hijack an active `'online'` room's `hostUid`.
4. Every room peer record at `/mpRooms/{roomId}/peers/{peerId}` enforces the Master Gate `exists(/mpRooms/$(roomId))`, forbids banned UIDs from creating or updating peer state, and restricts moderation fields (`isBanned`, `role`) strictly to the active room host.
5. Every persistent 24/7 cloud world at `/mpWorlds/{worldId}` enforces immutable `ownerUid`/`worldId`/`createdAt` and restricts destructive actions (`structures` wipe, `cleanSnapshot` writes, `resetNonce` bump, `epoch` increment, `bannedUids`) strictly to `ownerUid` or the current `activeHostUid`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Read/Write**: Read or write `/users/u1/cloudSaves/slot_1` or `/mpRooms/r1` with `request.auth == null`.
2. **Unverified Email Write**: Write `/users/u1/cloudSaves/slot_1` or create `/mpRooms/r1` with `request.auth.token.email_verified == false`.
3. **Cross-User Read (`get`)**: Authenticated as `u2` reading `/users/u1/cloudSaves/slot_1`.
4. **Cross-User List (`list`)**: Authenticated as `u2` listing `/users/u1/cloudSaves`.
5. **Identity Spoofing on Create**: Authenticated as `u1` creating `/users/u1/cloudSaves/slot_1` with `ownerId: "u2"` or `/mpRooms/r1` with `hostUid: "u2"`.
6. **Shadow Field Injection**: Creating `/users/u1/cloudSaves/slot_1` or `/mpRooms/r1` with extra key `isAdmin: true` or `role: "admin"`.
7. **Slot ID / Room ID Mismatch / Path Poisoning**: Writing `/users/u1/cloudSaves/slot_99` or setting `slotId: "slot_2"` inside `/users/u1/cloudSaves/slot_1`.
8. **Orphaned Save or Peer (Missing Parent Doc)**: Creating `/users/u1/cloudSaves/slot_1` without `/users/u1`, or `/mpRooms/r1/peers/u1` without `/mpRooms/r1`.
9. **Client-Spoofed Timestamp**: Creating or updating with client `createdAt` / `updatedAt` != `request.time`.
10. **Immutable Field Mutation / Host Hijack on Update**: Guest updating an active `online` `/mpRooms/r1` to claim `hostUid`, or removing themselves from `bannedUids`.
11. **Type / Boundary Poisoning**: Writing `playerCount: 99`, `maxPlayers: 50`, `structures` > 500 items, or oversized strings.
12. **Blanket `/users` Scrape or Non-Host World Reset**: Executing `getDocs(collection(db, 'users'))` or a regular guest resetting `epoch`/`resetNonce` on `/mpWorlds/w1`.
