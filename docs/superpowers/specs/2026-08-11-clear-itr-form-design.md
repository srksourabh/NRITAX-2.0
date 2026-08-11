# Clear ITR form (ITR-2 / ITR-3)

Date: 2026-08-11  
Status: approved (approach C)

## Goal

On the filing page, let the user wipe all filled ITR fields for the **current**
form (ITR-2 or ITR-3) without leaving the page or changing form type.

## Decisions

| Topic | Choice |
| --- | --- |
| Scope | Full blank of current form via existing `blankReturn(form)` |
| Navigation | Stay on `file` step; keep `form` / `picked` unchanged |
| Confirm | Browser confirm: “Clear all entries on this return?” |
| Button | Secondary, label **Clear form**, in wizard action row |
| Identity | Re-apply filing-session identity (PAN/name/DOB/mobile) after blank, same as form start — user stays on page with shell identity, not empty GEN |
| Draft / validation | Clear validation report, staged report, download flag, and notice; set a short “Form cleared” notice |
| Autosave | Skip one autosave cycle after clear (same pattern as form switch) so a wiped return is not immediately overwritten by a stale draft write |

## Out of scope

- Clearing only the active schedule
- Deleting saved drafts on the server
- Leaving the filing route or switching ITR-2 ↔ ITR-3
- Clearing the onboarding / filing session cookie itself

## Success criteria

1. On ITR-2 and ITR-3 file step, **Clear form** appears next to Save / Validate.
2. Cancel on confirm leaves data unchanged.
3. Confirm resets fields/tables to blank for the current form, keeps page and form type, restores session identity when present.
4. User can continue editing immediately without re-picking the form.
