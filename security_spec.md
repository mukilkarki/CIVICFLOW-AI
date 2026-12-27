# CIVICFLOW AI — Firestore Security Specification

## 1. Data Invariants
1. A registered user may only create their own `/users/{uid}` document with `role == 'citizen'`. Self-escalation to `authority` or `administrator` is strictly prohibited.
2. Only verified administrators (`isAdmin()`, bootstrapped via verified `vinokannan176@gmail.com` or `/admins/{uid}`) may provision `/admins/{uid}` or `/authorities/{uid}` records.
3. A `citizen_reports/{reportId}` document must have `userId == request.auth.uid` on creation, initial `status == 'submitted'`, bounded strings and `imageUrls.size() <= 3`, and server timestamp `request.time`.
4. Citizens may read/list strictly their own `citizen_reports` and `notifications`, never other citizens' private complaints or contact info.
5. Optional contact PII (`contactEmail`, `contactPhone`) is isolated in `/citizen_reports/{reportId}/private/contact`.
6. Public map `incidents/{incidentId}` carry `isPublicSafe == true` and zero private citizen identifiers.
7. Operational entities (`work_orders`, `duplicate_groups`, `geographic_hotspots`, `departments`, `maintenance_teams`) may only be modified by verified authorities or administrators.
8. `audit_logs/{logId}` are append-only: neither updates nor deletes are permitted.
9. AI agent analysis records (`agent_analyses/{analysisId}`) never officially resolve, reject, or assign work orders autonomously.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Fail with PERMISSION_DENIED)
1. **Self-Role Escalation**: Citizen creates `/users/abc` with `{ role: "administrator" }`.
2. **Role Mutation Attack**: Citizen updates `/users/abc` changing `role` from `"citizen"` to `"authority"`.
3. **Spoofed Email Admin Attack**: User with `email: "vinokannan176@gmail.com"` and `email_verified: false` tries to list `/audit_logs`.
4. **Shadow Field Injection**: Citizen creates `/citizen_reports/R1` including extra field `isOfficiallyVerified: true`.
5. **Identity Spoofing on Report**: User A creates `/citizen_reports/R2` with `userId: "user_B"`.
6. **Direct Status Bypass**: Citizen updates own report setting `status: "resolved"` directly.
7. **ID Poisoning**: Creating `/citizen_reports/<200-char string>` or containing `/` / `$`.
8. **Array Flooding**: Creating report with `imageUrls` containing 25 items.
9. **Timestamp Forgery**: Creating report with client-chosen `createdAt` in 1999 instead of `request.time`.
10. **Blanket Query Scrape**: Citizen runs unrestricted `list` on `/citizen_reports` without `where('userId', '==', uid)`.
11. **Audit Log Tampering**: Authority tries to `update` or `delete` an existing `/audit_logs/{id}` document.
12. **PII Leak Attempt**: Citizen B tries to `get` `/citizen_reports/R_A/private/contact`.
