# GearLoan architecture

The React application uses the same origin as the Express API in Docker. Vite provides an API proxy during development. React Context tracks the signed-in account, TanStack Query manages server data, and mutations invalidate cached views after the server responds.

API routes validate incoming data and enforce role and ownership. The loan service obtains MySQL row locks in borrower, equipment, and loan order. It reads the current state under READ COMMITTED. The generated `active_equipment_id` unique index permits one approved or borrowed loan per item. Status updates and lifecycle events commit together.

Equipment availability and loan overdue flags are computed from current records. The API stores timestamps in UTC and the web client shows Vietnam time.

```mermaid
erDiagram
    USERS ||--o{ LOANS : borrows
    USERS ||--o{ LOAN_EVENTS : performs
    CATEGORIES ||--o{ EQUIPMENT : groups
    EQUIPMENT ||--o{ LOANS : has
    LOANS ||--o{ LOAN_EVENTS : records
```

The infrastructure-only `sessions` table stores Express sessions. A password reset changes the password-derived credential fingerprint. Each protected request checks that fingerprint and the member's active state.
