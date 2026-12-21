# CampusCycle Backend — Test Results

## Run Summary

- **Command:** `npm test` (`node --test tests/*.test.js`)
- **Test Database:** Isolated single-node replica set (`MongoMemoryReplSet`, WiredTiger storage engine) supporting MongoDB multi-document transactions
- **Node.js Version:** `v24.20.0`
- **Outcome:** **16 passed, 0 failed, 0 skipped, 0 cancelled** (`5972.22 ms` total duration)

---

## Section 6.14 Required Test Cases

| # | Test Case | Expected HTTP | Actual HTTP | Result | Duration |
| --- | --- | --- | --- | --- | --- |
| 1 | Register new email (`passwordHash` not returned) | `201` | `201` | PASS | `278.66 ms` |
| 2 | Register duplicate email | `409` | `409` | PASS | `9.90 ms` |
| 3 | Login with wrong password | `401` | `401` | PASS | `244.33 ms` |
| 4 | Protected route without token | `401` | `401` | PASS | `3.31 ms` |
| 5 | Unverified student creates listing | `403` | `403` | PASS | `249.21 ms` |
| 6 | Sale with negative price | `400` | `400` | PASS | `6.72 ms` |
| 7 | Edit another student's listing | `403` | `403` | PASS | `9.95 ms` |
| 8 | Accept two requests for same item simultaneously (`Promise.all`) | One `200`, one `409` | One `200`, one `409` | PASS | `69.11 ms` |
| 9 | Search available books | `200` | `200` | PASS | `17.24 ms` |
| 10 | Upload unsupported file (`.jpg` with `%PDF-1.4` magic bytes) | `400` | `400` | PASS | `10.19 ms` |
| 11 | Confirm handover by nonparticipant | `403` | `403` | PASS | `12.53 ms` |
| 12 | Export own history as CSV (after both participants confirm) | `200` | `200` | PASS | `160.65 ms` |

---

## Additional Gap & Security Verification Tests

| Test Case | Verified Behavior | Result | Duration |
| --- | --- | --- | --- |
| Email verification flow | `POST /api/auth/resend-verification` prints link, `POST /api/auth/verify-email` succeeds (`200`), token reuse fails (`400`) | PASS | `27.91 ms` |
| Verified actors & listing setup | Verified student, moderator, and admin setup + sale listing creation (`201`) | PASS | `2092.25 ms` |
| Valid PNG upload & streaming | `POST /api/listings/:id/images` (`201`) and `GET /api/listings/:id/images/:imageId` (`200`, `image/png`) | PASS | `27.63 ms` |
| Cancellation, moderation & role rules | Duplicate pending request blocked (`409`); reserved listing edit/delete blocked (`409`); `POST /api/reports` (`201`), `GET /api/admin/reports` (`200`), `PATCH /api/admin/listings/:id/hide` (`200`), cancelled accepted request keeps moderated listing `hidden`; moderator cannot change roles (`403`) and can suspend students (`200`) | PASS | `114.18 ms` |

---

## Notes

- All 16 tests ran against real Mongoose schemas, indexes (including the partial unique pending-request index), and MongoDB transactions.
- CSV export test explicitly verified spreadsheet formula-injection neutralization (`'=CMD('calc')`).
