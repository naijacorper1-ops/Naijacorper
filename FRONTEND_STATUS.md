# Frontend status — reply to backend review (Dec 2026)

## What changed in this round

| # | Item | Change |
|---|------|--------|
| 1 | Groups | Owners can **edit** a group (description + state — `PATCH /groups/{group}`; the API doesn't allow renaming), **upload/change the group picture** (`PATCH /groups/{group}/avatar`, camera button on the group icon or in *Edit group*), and open a clear **Members** list (`GET /groups/{group}/members`, owner is labelled). Join, leave, delete, report and group posts were already wired. |
| 2 | Explore | All 17 categories use the same card in one responsive grid (6 per row on desktop, 3 on phones). No chip row, no scrollbar. Header wraps cleanly on mobile. Every category filters `GET /explore` and can be chosen when sharing a tip (`POST /explore`). No static data on this page. |
| 3 | Community | Group name (and every detail-page title: post, place) is now white on the green background; back button restyled for contrast. |
| 4 | Marketplace | Category chips keep horizontal scrolling but the scrollbar is hidden on desktop; arrow buttons + mouse wheel scroll the row. Mobile behaviour unchanged. Same fix applied to Community, Opportunities and State guides chip rows. |
| 5 | Opportunities | Still static (see below). |
| 6 | Events | UI rebuilt around the approval workflow (see below). Still in-memory until the API exists. |
| 7 | PPA reviews | Still static (see below). |
| 8 | State guides | Redesigned: state picker (all 37), quick facts (capital, camp, cost, pace), 4 detail cards, corper tips, a general checklist and safety card, and live links into Explore / Community / Marketplace for the chosen state. Content is static — see below. |
| 9 | People to follow | Its search is now local to the page (`GET /users/search`, results shown in place). The navbar search no longer mirrors any page search box and clears after submitting. |
| 10 | Favicon | NaijaCorper logo (`favicon.ico`, 32px, 192px, apple-touch-icon); tab title is "NaijaCorper". |
| — | Profile picture (all accounts incl. admin) | Camera button on your own avatar uploads straight away (`PATCH /users/me/avatar`). The photo is resized in the browser (max 1024px JPEG) so uploads stay well under 5 MB, and the profile page + navbar update immediately. Previously the picture only updated in the edit modal, so it looked like nothing happened. |

## Static data (no backend yet)

All of this lives in `src/data/` and `src/features/events/eventsService.js`.

### Opportunities — `src/data/mock.js` → `opportunities`, `opportunityFilters`
Shape the page expects per item:
```json
{ "id": "o1", "type": "Jobs | Internships | Scholarships | Training",
  "title": "Frontend Developer (Entry)", "org": "Paystack", "loc": "Remote · Nigeria",
  "meta": "Full-time · ₦300k–450k", "desc": "…" }
```
Suggested API: `GET /opportunities?type=&state=&q=&cursor=` → `{ opportunities: [...], nextCursor }`, plus `GET /opportunities/{id}`. Fields we'd like from the backend: `id, type, title, organization, location, state, isRemote, salaryOrStipend, deadline, description, applyUrl, createdAt`. "Save" and "Apply now" are placeholders today (toast only) — tell me if you want `POST /opportunities/{id}/save` or an external `applyUrl`.
The global search also filters this static list.

### PPA reviews — `src/data/mock.js` → `ppas`
```json
{ "id": "ppa1", "name": "Paystack", "loc": "Lagos", "rating": 4.6, "reviews": 31,
  "env": "Excellent", "learning": "High", "workload": "Moderate", "review": "…" }
```
The page currently only lists PPAs (no submit form). Suggested API: `GET /ppas?state=&q=&cursor=` → `{ ppas: [{ id, name, state, lga, averageRating, reviewCount, environment, learning, workload, topReview }], nextCursor }`, `GET /ppas/{id}/reviews`, `POST /ppas/{id}/reviews` `{ rating 1–5, environment, learning, workload, text }`. I'll add the review form once the shape is agreed.

### Events — `src/features/events/eventsService.js`
The page only talks to this file; each function has the endpoint it should become in a comment, so integration is a swap of function bodies.
- Admins and **verified** users (`me.isVerified`) see *Create/Submit event*.
- Admin events → `PUBLISHED` immediately. Corps-member events → `PENDING`, visible only to the creator (*My submissions*, with status badge) and admins (*Pending review* tab with Approve / Reject + reason).
- Event shape and the suggested endpoints (`GET /events`, `GET /events/mine`, `POST /events`, `GET /admin/events?status=PENDING`, `PATCH /admin/events/{id}/decision`, `DELETE /events/{id}`, `POST|DELETE /events/{id}/rsvp`) are documented at the top of that file.

### State guides — `src/data/stateGuides.js`
6 written guides (Lagos, Oyo, Enugu, FCT, Ogun, Rivers); other states show a "coming soon" card plus live community links. The content should be checked by someone who served in each state. Options: keep it in the repo, or move it to a small admin-editable endpoint (`GET /state-guides/{state}`).

### Assistant — `src/data/mock.js` → canned answers (not connected to any API).

## Backend endpoints

**Integrated:** auth (register, login, refresh, logout, verify-email, resend-verification, forgot/reset password), users (me, edit, avatar set/remove, search, profile, posts, followers, following, follow/unfollow, block/unblock, mute/unmute), onboarding (journey stage, prospective details, serving details), posts (create, get, delete, poll vote, like/unlike, comments, replies, delete comment), feed + trending, notifications (list, unread count, read-all), messaging (all + Socket.IO), marketplace (create, list, mine, get, delete, mark sold/available), uploads (post media, listing image), explore (create, list, get, delete), **groups (all 11)**, hashtags (trending, search, tag posts), reports, admin (stats, audit logs, users + deactivate/reactivate/role/verification, verifications + document + decision, reports + decision, posts + delete, listings + remove/restore, groups + delete, delete comment, delete explore tip).

**Not integrated yet:**
- `POST /onboarding/verification-document`, `GET /onboarding/verification` — there's no screen for users to submit their verification document yet. This matters for Events (only verified users can submit).
- `POST /auth/change-password`, `POST /auth/logout-all`, `DELETE /users/me` — no account-settings screen yet.
- `PATCH /marketplace/listings/{id}` — sellers can mark a listing sold or delete it, but can't edit its details yet.
- `GET /users/me/blocked`, `GET /users/me/muted` — no "blocked / muted accounts" list yet (blocking itself works).
- `GET|PATCH /notifications/preferences`, `PATCH /notifications/{id}/read` (we only use read-all).
- `GET /marketplace/sellers/{username}` and `/listings`, `POST /marketplace/listings/{id}/report` (listings are reported via the generic `POST /reports`).

Happy to pick these up next — the verification-document flow first, since Events depends on it.
