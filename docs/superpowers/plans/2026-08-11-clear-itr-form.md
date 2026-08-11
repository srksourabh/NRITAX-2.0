# Clear ITR Form Implementation Plan

> **For agentic workers:** Implement task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Add a confirmed **Clear form** control on the ITR-2/ITR-3 filing page that blanks return data without leaving the page.

**Architecture:** Pure helper `clearedReturn(form, session)` builds a blank return and re-applies filing-session identity. `FilingWizard` calls it after `window.confirm`, mirroring `loadSampleData` autosave/notice patterns.

**Tech Stack:** Next.js / React (`FilingWizard`), existing `emptyReturn` / `blankReturn` meta, Vitest.

---

### Task 1: Pure clear helper + test

**Files:**
- Create: `web/src/lib/filing/clear-return.ts`
- Create: `web/src/lib/filing/clear-return.test.ts`

- [x] **Step 1:** Failing test — cleared ITR-2 drops filled fields; restores session PAN/name when session present; keeps form type.
- [x] **Step 2:** Implement `clearedReturn`.
- [x] **Step 3:** Tests pass.

### Task 2: Wire Clear form in FilingWizard

**Files:**
- Modify: `web/src/components/filing/FilingWizard.tsx`

- [x] **Step 1:** `clearForm()` with confirm; skip autosave; reset report/staged/jsonDownloaded; notice “Form cleared.”
- [x] **Step 2:** Secondary button **Clear form** in action row next to Save draft.

### Task 3: Verify

- [x] Run `clear-return` tests.
- [x] Lint touched files.
