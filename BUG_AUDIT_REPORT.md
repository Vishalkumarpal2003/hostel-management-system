# Bug Audit Report — Hostel Management System (HostelHub)

**Project:** Hostel Management System (MERN Stack)  
**Scope:** Backend Express API (`server/`), Memory Fallback Store (`server/config/memoryStore.js`), Mongoose Models (`server/models/`), React Frontend (`client/`), and Vercel Serverless Configuration (`api/`, `vercel.json`).

---

## Bugs & Edge Cases Identified and Fixed

### 1. Incorrect `this` Context in In-Memory Store `.save()` Uniqueness Enforcement
- **File:** `server/config/memoryStore.js`
- **Issue:** Inside `wrapped.save = async function ()`, uniqueness validation called `this._enforceUnique(this, this._id)`. Because `this` inside `wrapped.save` points to the wrapped document instance rather than `MemoryCollection`, calling `.save()` on any updated `Room`, `Student`, or `Fee` document threw `TypeError: this._enforceUnique is not a function`.
- **Fix:** Captured collection reference as `const self = this;` and changed the call to `self._enforceUnique(this, this._id)`.
- **Verified By:** `Student CRUD` and `Fee CRUD` update operations in `server/tests/apiTest.js`.

### 2. Missing `err.keyPattern` on Duplicate Key Errors in In-Memory Store
- **Files:** `server/config/memoryStore.js`, `server/middleware/errorMiddleware.js`
- **Issue:** `errorMiddleware.js` inspects `err.keyPattern` on MongoDB `11000` errors to report the conflicting field (`email`, `studentId`, `roomNumber`, or `month`). `createDuplicateError` in `memoryStore.js` only set `err.keyValue`, causing generic `"A record with this record already exists."` messages in zero-config mode.
- **Fix:** Added `err.keyPattern = { [field]: 1 }` in `createDuplicateError`.

### 3. Fee Uniqueness Comparison When `student` Field Is an ObjectId or Populated Object
- **File:** `server/config/memoryStore.js`
- **Issue:** Direct `String(r.student) === String(doc.student)` fails if a record or payload carries an object reference `{ _id: ... }` instead of a raw ID string.
- **Fix:** Normalized both sides using `String(r.student?._id || r.student)` before comparing against `doc.month`.

### 4. Room Occupancy Drift & Over-Allocation Prevention
- **Files:** `server/utils/roomSync.js`, `server/controllers/studentController.js`, `server/controllers/roomController.js`
- **Issue:** Naive increments/decrements on `room.occupiedCount` can drift if a student switches rooms, is deleted, or edits their assigned room. Additionally, room capacity could be exceeded on student creation/update, or reduced below active occupants, or occupied rooms deleted while housing students.
- **Fix:**
  - Implemented `syncRoomOccupancy(roomId)` to recompute `occupiedCount` directly from `Student.countDocuments({ assignedRoom })` and update `status` (`Occupied` when `occupiedCount >= capacity`, otherwise `Available`).
  - Implemented `ensureRoomHasCapacity(roomId, excludeStudentId)` returning HTTP `400` if a room is already full.
  - Added server-side guards in `updateRoom` (rejecting capacity reduction below `currentOccupied`) and `deleteRoom` (rejecting deletion when `currentOccupied > 0`).
  - Synced both `oldRoomId` and `newRoomId` whenever a student changes or vacates a room.

### 5. Cascading Cleanup of Student Fee Records on Student Deletion
- **File:** `server/controllers/studentController.js`
- **Issue:** Deleting a student without deleting their fee records leaves orphaned `Fee` rows whose `.populate('student')` resolves to `null`.
- **Fix:** Executed `await Fee.deleteMany({ student: student._id })` in `deleteStudent` before deleting the student and syncing their assigned room.

### 6. Automatic Billing Room Association & Payment Metadata on Fee Status Toggle
- **File:** `server/controllers/feeController.js`
- **Issue:** Marking a `Pending` fee as `Paid` did not automatically stamp `paidAt`, default `paymentMethod`, or generate a `transactionId`, whereas toggling back to `Pending` left stale payment timestamps/TXN IDs.
- **Fix:** Updated `createFee` and `updateFee` to attach the student's `assignedRoom`, auto-populate `paidAt`, `paymentMethod`, and `transactionId` when `Paid`, and clear them cleanly when reverted to `Pending`.

### 7. SPA Deep-Link Routing & Serverless Entry Packaging on Vercel
- **Files:** `vercel.json`, `package.json`, `api/index.js`
- **Issue:** Refreshing client-side React Router routes (`/students`, `/rooms`, `/fees`) on static hosting yields `404` without a catch-all rewrite, and Vercel serverless functions in `api/` require backend packages declared in root `package.json`.
- **Fix:** Configured `vercel.json` to rewrite `/api/(.*)` to `/api/index.js` and `/(.*)` to `/index.html`, set `"outputDirectory": "client/dist"`, and included Express/Mongoose/JWT/bcryptjs/cors/dotenv dependencies in root `package.json`.

---

## Audit Summary
- **Backend Automated Integration Tests:** 11 / 11 passing (`node server/tests/apiTest.js`)
- **Frontend Production Build:** Passed with zero errors (`npm run build --prefix client`)
- **Critical / Unresolved Bugs Remaining:** None
