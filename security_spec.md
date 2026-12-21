# Security Specification — DhakaThread Garments Manufacturing ERP

## 1. Data Invariants
1. No unauthenticated user may read or write any business collection (`buyers`, `orders`, `production_entries`, `inventory_items`, `employees`, `payroll`, `journal_entries`, etc.).
2. Users must have `email_verified == true` for all write operations.
3. Sensitive HR/Payroll (`employees`, `payroll`) and Finance (`accounts`, `journal_entries`, `payments`) collections are strictly restricted to Admins and authorized roles (`Factory Owner`, `General Manager`, `HR Manager`, `Accounts Manager`).
4. `stock_transactions` and `audit_logs` are immutable append-only ledgers (no client updates or deletes).
5. `journal_entries` enforce balanced double-entry (`totalDebit == totalCredit && totalDebit > 0`).
6. `inventory_items` reject negative `availableQty` or negative `reservedQty`.
7. Document IDs must match `^[a-zA-Z0-9_\-]+$` and stay within 128 characters.
8. `createdAt` must equal `request.time` on create; `createdBy` must equal `request.auth.uid` on create and remain immutable on update.
9. Users cannot escalate their own `role` inside `/users/{userId}` or add shadow fields to documents.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Admin Spoof**: `auth = { email: 'dihanmdzunnurain@gmail.com', email_verified: false }` trying to read `/payroll/2026-12` -> `PERMISSION_DENIED`.
2. **Self-Role Escalation**: Standard user updating `/users/{uid}` with `{ role: 'Super Admin' }` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection**: Creating `/buyers/b1` with extra `isAdminApproved: true` -> `PERMISSION_DENIED`.
4. **ID Poisoning**: Creating `/orders/` with 200-char ID or spaces/slashes -> `PERMISSION_DENIED`.
5. **Unbalanced Journal Entry**: Creating `/journal_entries/j1` with `{ totalDebit: 5000, totalCredit: 4000 }` -> `PERMISSION_DENIED`.
6. **Negative Stock Write**: Updating `/inventory_items/i1` with `{ availableQty: -15 }` -> `PERMISSION_DENIED`.
7. **Audit Log Tampering**: Updating or deleting `/audit_logs/l1` -> `PERMISSION_DENIED`.
8. **Stock Ledger Mutation**: Updating `/stock_transactions/tx1` -> `PERMISSION_DENIED`.
9. **Merchandiser Reading Payroll**: User with `role: 'Merchandiser'` reading `/payroll/p1` -> `PERMISSION_DENIED`.
10. **Forged Creator UID**: Creating `/orders/o1` with `createdBy: 'other-uid'` -> `PERMISSION_DENIED`.
11. **Backdated Timestamp**: Creating `/orders/o1` with client-forged `createdAt` != `request.time` -> `PERMISSION_DENIED`.
12. **Blanket List Query**: Unauthenticated or cross-factory `list` query on `/buyers` -> `PERMISSION_DENIED`.
