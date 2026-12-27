# AirSafe Home — Security Rules Specification

## Data Invariants
1. **Strict Owner Isolation (No Cross-User Reads/Writes):** Every document in `users`, `rooms`, and `maintenanceLogs` belongs to a single verified authenticated user (`ownerId == request.auth.uid` or `userId == request.auth.uid`).
2. **Verified Email Requirement:** All write operations require `request.auth.token.email_verified == true`.
3. **Immutable Identity & Timestamps:** `ownerId`, `uid`, `id`, and `createdAt` can never change on update. `createdAt` and `updatedAt` must equal `request.time`.
4. **No Shadow Fields:** Every `create` uses `hasAll()` + `hasOnly()`. Every `update` uses action-based `affectedKeys().hasOnly(...)` combined with `isValid[Entity](incoming())`.
5. **PII Isolation:** `users/{userId}` stores email and is strictly restricted to `isOwner(userId)` — never readable by other authenticated users.
6. **Hard Boundary Limits:** Every string field enforces `.size() <= max`, every numeric threshold enforces safe min/max ranges, and every ID matches `^[a-zA-Z0-9_\-]+$`.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read of `/rooms`:** Request with `auth == null`.
2. **Cross-owner read of `/rooms/{otherRoomId}`:** User B attempting `get` on User A's room.
3. **Unscoped `list` query on `/rooms`:** Query missing `where('ownerId', '==', uid)`.
4. **Identity spoofing on `create /rooms`:** User A sets `ownerId: "userB"`.
5. **Owner hijack on `update /rooms`:** User A updates `ownerId` from `userA` to `userB`.
6. **Shadow/ghost field on `create /rooms`:** Payload includes `isAdmin: true`.
7. **Shadow/ghost field on `update /rooms`:** Payload includes `role: "owner"`.
8. **Value poisoning on `thresholds`:** Setting `co2On: "900"` (string) or `co2On: 999999`.
9. **ID poisoning on `/rooms/{longInvalidId}`:** Document ID containing spaces or > 128 chars.
10. **Forged timestamp on `create /rooms`:** Client passes a past `createdAt` != `request.time`.
11. **Unverified email write:** User with `email_verified: false` tries to create a room.
12. **PII read leak on `/users/{otherUid}`:** User B attempts `get` on User A's private profile.
