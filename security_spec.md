# Security Specification — صوّب

## 1. Data Invariants
- A `UserProfile` document at `/users/{userId}` can only be read, created, or updated by the authenticated user whose `request.auth.uid == userId`.
- `uid`, `email`, and `createdAt` on `/users/{userId}` are immutable after creation.
- `StationRecord` documents at `/users/{userId}/stations/{stationKey}` require the parent `/users/{userId}` document to exist (or be created atomically), must enforce `userId == request.auth.uid`, bounded `levelId` (1–20), `stationId` (1–10), `bestAccuracy` (0–100), `stars` (0–3), and server-verified `request.time`.
- Blanket reads and cross-user queries are denied.

## 2. Dirty Dozen Payloads (All Must Be Rejected)
1. Unauthenticated read of `/users/userA`.
2. User B attempting `get` on `/users/userA`.
3. User B attempting `list` on `/users` or `/users/userA/stations`.
4. User A creating `/users/userA` with `uid: "userB"` (identity spoofing).
5. User A creating `/users/userA` with an extra shadow field `isAdmin: true`.
6. User A creating `/users/userA` with a 2KB `name` string.
7. User A creating `/users/userA` with invalid `gender: "other"`.
8. User A creating `/users/userA` with forged `createdAt` not equal to `request.time`.
9. User A updating `/users/userA` to change `uid` or `createdAt`.
10. User A creating `/users/userA/stations/L1_S1` with `levelId: 99`.
11. User A creating `/users/userA/stations/L1_S1` with `stars: 5`.
12. User A writing `/users/userA/stations/invalid..id` containing non-alphanumeric characters.
