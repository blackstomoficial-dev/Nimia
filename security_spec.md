# Security Specification — NOIR D'OR Sorteo de Perfumes

## 1. Data Invariants
1. **PII Isolation (Split Collection)**: Participant `email` and `phoneOrRef` live exclusively in `/raffles/{raffleId}/registrations/{registrationId}` and are readable only by `resource.data.userId == request.auth.uid` or a verified Admin. Public `/raffles/{raffleId}/slots/{slotId}` documents strictly forbid `email` or `phoneOrRef` keys.
2. **Promo Math Integrity**: Every registration must satisfy `paidTickets >= 1 && paidTickets <= 10`, `freeTickets == int(paidTickets / 2)`, `totalSlots == paidTickets + freeTickets`, `totalSlots >= 1 && totalSlots <= 15`, and `totalAmountSoles == paidTickets * 10`.
3. **Self-Approval Prevention**: Non-admin participants can only create registrations with `status == 'pending'` and `userId == request.auth.uid`. Participants can never update or delete registrations or write to `/slots`.
4. **Master Gate**: Every `registration` and `slot` creation must verify that the parent `/raffles/{raffleId}` document exists.
5. **Atomicity Guarantee**: Every `/slots/{slotId}` creation must verify via `existsAfter` / `getAfter` that the referenced registration exists and has `status == 'approved'` in the same atomic write/state.
6. **Temporal Integrity**: `createdAt`, `updatedAt`, and `approvedAt` must strictly equal `request.time` on creation/update and remain immutable afterward.
7. **Admin Verification**: Bootstrapped admin check strictly requires `request.auth.token.email == 'blackstom.oficial@gmail.com' && request.auth.token.email_verified == true`.
8. **Past Raffles Archive Integrity**: `/raffles/{raffleId}/pastRaffles/{pastRaffleId}` stores zero PII, enforces `editionOrder` (`1..999`), `winnerSlotNumber` (`1..15`), `boxEdition` (`mujer|hombre|duo`), strict string size caps, parent `/raffles/{raffleId}` existence on create, immutable `createdAt`, and admin-only mutations.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing**: Non-admin creates a registration with `userId: "victim-uid"` instead of `request.auth.uid`. -> `PERMISSION_DENIED`
2. **Self-Approval Escalation**: Non-admin creates a registration directly with `status: "approved"`. -> `PERMISSION_DENIED`
3. **Shadow Field Injection**: Non-admin creates a registration including ghost field `isAdmin: true` or `extraFreeSlots: 10`. -> `PERMISSION_DENIED`
4. **Promo Math Manipulation**: Non-admin submits `paidTickets: 1, freeTickets: 5, totalSlots: 6, totalAmountSoles: 10`. -> `PERMISSION_DENIED`
5. **Slot Cap Overflow**: Payload attempts to create a slot with `slotNumber: 16` or `totalSlots: 20`. -> `PERMISSION_DENIED`
6. **PII Leak Attempt**: Authenticated non-admin attempts `get` or `list` on another user's registration document. -> `PERMISSION_DENIED`
7. **Unverified Admin Email Spoof**: User with email `blackstom.oficial@gmail.com` and `email_verified: false` attempts admin approval. -> `PERMISSION_DENIED`
8. **ID Poisoning**: Attacker attempts to create a document with a 200-char or invalid-character ID (`../bad$id`). -> `PERMISSION_DENIED`
9. **String Resource Exhaustion**: Attacker submits a 500-char `displayName` or 2000-char `email`. -> `PERMISSION_DENIED`
10. **Forged Client Timestamp**: Attacker submits a past `createdAt` timestamp instead of `request.time`. -> `PERMISSION_DENIED`
11. **Direct Slot Injection**: Non-admin tries to write directly to `/raffles/main-raffle/slots/slot-01`. -> `PERMISSION_DENIED`
12. **Orphaned Slot Write**: Admin tries to create a slot referencing a non-existent or `pending` `registrationId`. -> `PERMISSION_DENIED`
13. **Non-Admin Historical Archive Tampering**: Verified non-admin attempts to create, update, or delete a document in `/raffles/main-raffle/pastRaffles/{id}`. -> `PERMISSION_DENIED`
14. **Past Raffle Value Poisoning & Shadow Field**: Admin attempts to write `winnerSlotNumber: 99`, invalid `boxEdition: "otro"`, or PII shadow field `winnerEmail: "x@y.com"` into `/pastRaffles`. -> `PERMISSION_DENIED`
