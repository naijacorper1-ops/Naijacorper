# Frontend status — reply to backend review (Dec 2026, round 2)

## What changed in this round

| # | Item | Change |
|---|------|--------|
| 1 | Opportunities | Now fully on the API. Browse `GET /opportunities` with type chips, search (`q`), work mode, schedule and state filters. Detail modal (`GET /opportunities/{id}`) with pay, duration, deadline and **Apply now** (`applyUrl`) / **Apply by email** (`applyEmail`). Anyone allowed to post gets **Post opportunity** + a **My posts** tab (`GET /opportunities/mine`, status filter, rejection/removal reason shown). Owners can edit (`PATCH`), close/reopen (`PATCH …/status`) and delete; admins can edit or remove/restore any post. `/opportunities?id=…` opens one post (used by global search, which now queries the API too). |
| 2 | Events | Now fully on the API, following the approval workflow. Tabs: Upcoming, I'm going (`/events/going`), Past, My events (`/events/mine`, every status) and, for admins, Pending review. Filters: search, category, format, state. Create/edit form covers every field of `CreateEventDto` incl. cover photo (`POST /uploads/event-cover`), start/end in Nigerian time (sent with `+01:00`), physical / online / hybrid. Admin events publish at once; everyone else's go to `PENDING` and show a "waiting for review" note. RSVP (`POST/DELETE …/rsvp`), Who's going (`…/attendees`, organiser + admins), Cancel (`POST …/cancel`, optional message to attendees), Delete (only once not live, as the API requires). Admins approve/reject from the Pending tab or Admin → Approvals, and remove/restore with a reason. |
| 3 | PPA reviews | Now fully on the API. Browse `GET /ppas` (search, state, sector) showing rating, the four scores and the highlight quote. PPA detail (`GET /ppas/{id}` + `/reviews`) with rating distribution and paged reviews (anonymous by default). **Write a review** (verified serving/ex corps members): PPA picker with live suggestions (`/ppas/suggest`) or "add as new PPA" (name + state, optional LGA/sector), star rating, environment / learning / workload / staff relationship, text, anonymous toggle. **My reviews** tab; edit and delete your own. |
| 4 | Sidebar hover | The selected menu item kept turning white-on-pale-green on hover (`.sidenav__link--sub:hover` / `--admin:hover` overrode the active colour). Active + hover now keep dark-green text/icon on a slightly darker pale-green pill, in the user and admin menus. |
| 5 | Delete confirmations | New `ConfirmDialog` (app-styled modal, explains the consequences, Cancel / Delete, shows API errors inline). Used for deleting a group, events, opportunities, PPA reviews and comments. No `window.confirm` left in the app. Admin removals use the existing reason dialog. |
| 6 | Comments & replies | Post page rebuilt X-style: the post and reply box sit in one card ("Replying to @user", growing text box, Enter to send, Shift+Enter for a new line). Replies are in their own card; each comment's replies hang off a line from its avatar with rounded elbows to each reply's avatar. **Reply** opens an inline reply box inside that thread (no more scrolling to the top); replying to a reply pre-fills the @mention. |
| — | Admin → Approvals | New admin tab: Events / Opportunities queues (`/admin/events`, `/admin/opportunities`, default `status=PENDING`, oldest first) with Approve, Reject (reason), Remove (required reason), Restore; and PPA reviews (`/admin/ppa-reviews`, author shown even when anonymous) with Delete + reason. The tab badge and overview cards use `needsAttention.pendingEvents` / `pendingOpportunities` if `/admin/stats` returns them. |

### Notes for the backend
- The live OpenAPI spec documents request bodies but not response bodies for these modules. The frontend reads the documented fields (`rsvpCount`, `viewerRsvp`, `isMine`, `highlight`, `ratingDistribution`, `myReview`, …) and accepts lists named `events` / `opportunities` / `ppas` / `reviews` (or the first array in the answer). If a field name differs, the mapping lives in one place per feature: `eventsService.js`, `opportunitiesService.js`, `ppaService.js` and `src/lib/content.js` (`reasonOf`, `ownerOf`, `isOwnedBy`).
- Moderator reasons are read from `rejectionReason`, `removalReason`, `cancellationReason` (or `reason`).
- It would help if `/admin/stats → needsAttention` included `pendingEvents` and `pendingOpportunities`.
- 403 codes `VERIFICATION_REQUIRED` and `ROLE_NOT_ALLOWED` now show a readable message.

## Static data (no backend yet)

All of this lives in `src/data/`.

### State guides — `src/data/stateGuides.js`
6 written guides (Lagos, Oyo, Enugu, FCT, Ogun, Rivers); other states show a "coming soon" card plus live community links. The content should be checked by someone who served in each state. Options: keep it in the repo, or move it to a small admin-editable endpoint (`GET /state-guides/{state}`).

### Assistant — `src/data/mock.js` → canned answers (not connected to any API).

## Backend endpoints

**Integrated:** opportunities (all 12 incl. admin), events (all 17 incl. admin + cover upload), PPA reviews (all 10 incl. admin), auth (register, login, refresh, logout, verify-email, resend-verification, forgot/reset password), users (me, edit, avatar set/remove, search, profile, posts, followers, following, follow/unfollow, block/unblock, mute/unmute), onboarding (journey stage, prospective details, serving details), posts (create, get, delete, poll vote, like/unlike, comments, replies, delete comment), feed + trending, notifications (list, unread count, read-all), messaging (all + Socket.IO), marketplace (create, list, mine, get, delete, mark sold/available), uploads (post media, listing image), explore (create, list, get, delete), **groups (all 11)**, hashtags (trending, search, tag posts), reports, admin (stats, audit logs, users + deactivate/reactivate/role/verification, verifications + document + decision, reports + decision, posts + delete, listings + remove/restore, groups + delete, delete comment, delete explore tip).

**Not integrated yet:**
- `POST /onboarding/verification-document`, `GET /onboarding/verification` — there's no screen for users to submit their verification document yet. This matters for Events, Opportunities and PPA reviews (corps members need the verified badge to post).
- `POST /auth/change-password`, `POST /auth/logout-all`, `DELETE /users/me` — no account-settings screen yet.
- `PATCH /marketplace/listings/{id}` — sellers can mark a listing sold or delete it, but can't edit its details yet.
- `GET /users/me/blocked`, `GET /users/me/muted` — no "blocked / muted accounts" list yet (blocking itself works).
- `GET|PATCH /notifications/preferences`, `PATCH /notifications/{id}/read` (we only use read-all).
- `GET /marketplace/sellers/{username}` and `/listings`, `POST /marketplace/listings/{id}/report` (listings are reported via the generic `POST /reports`).

Happy to pick these up next — the verification-document flow first, since Events, Opportunities and PPA reviews all depend on the verified badge.
