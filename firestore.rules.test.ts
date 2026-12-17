/**
 * Security Rules Specification Verification Cases (Reference Matrix for security_spec.md)
 * Executed against Firestore Rules design to document expected PERMISSION_DENIED boundaries.
 */
export interface DirtyDozenRuleCheck {
  id: number;
  name: string;
  targetPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_RULE_MATRIX: DirtyDozenRuleCheck[] = [
  { id: 1, name: 'Unauthenticated Read/Write', targetPath: '/users/u1/cloudSaves/slot_1', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified Email Write', targetPath: '/mpRooms/room_1', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Cross-User Read', targetPath: '/users/u1/cloudSaves/slot_1', operation: 'get', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'Cross-User List', targetPath: '/users/u1/cloudSaves', operation: 'list', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Identity Spoofing on Create', targetPath: '/mpRooms/room_1', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Shadow Field Injection', targetPath: '/users/u1/cloudSaves/slot_1', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Slot ID Mismatch / Path Poisoning', targetPath: '/users/u1/cloudSaves/slot_99', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Orphaned Peer (Missing Parent Room)', targetPath: '/mpRooms/missing/peers/u1', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Client-Spoofed Timestamp', targetPath: '/users/u1/cloudSaves/slot_1', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Banned Guest Host Hijack / Unban', targetPath: '/mpRooms/room_1', operation: 'update', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Type / Boundary Poisoning (maxPlayers > 10)', targetPath: '/mpRooms/room_1', operation: 'create', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Guest Destructive 24/7 World Reset', targetPath: '/mpWorlds/world_1', operation: 'update', expected: 'PERMISSION_DENIED' },
];
