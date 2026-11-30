# GearLoan — Equipment Borrowing Management System

**System specification / implementation blueprint v1.0**

Mục tiêu: dự án full-stack JavaScript portfolio cho vị trí JavaScript Developer Intern. Nghiệp vụ vừa sức, triển khai hoàn chỉnh, UI hiện đại. Ngôn ngữ giao diện, API, code, commit và README: tiếng Anh. Đây là đặc tả thiết kế, không phải báo cáo đã triển khai.

## 1. Phạm vi và người dùng

GearLoan giúp một CLB sinh viên quản lý từng thiết bị vật lý (camera, microphone, tripod, laptop, projector...), tiếp nhận yêu cầu mượn, phê duyệt, bàn giao và nhận trả. Mỗi lượt mượn chỉ chứa một thiết bị. Một thiết bị có một mã tài sản duy nhất; nếu có 3 camera giống nhau, tạo 3 bản ghi riêng. Không có cột quantity.

| Use case | MEMBER | ADMIN |
|---|---|---|
| Login, logout, xem tài khoản | Có | Có |
| Xem danh mục và thiết bị không thanh lý | Có | Có, gồm cả thanh lý |
| Gửi yêu cầu mượn | Có | Không |
| Xem danh sách, chi tiết và lịch sử lượt mượn | Của mình | Toàn bộ |
| Hủy yêu cầu PENDING / APPROVED | Của mình | Toàn bộ |
| Approve / Reject | Không | Có |
| Check out (bàn giao) / Return (nhận lại) | Không | Có |
| Quản lý danh mục, thiết bị | Không | Có |
| Tạo và cập nhật tài khoản member | Không | Có |
| Dashboard | Cá nhân | Toàn hệ thống |

### 1.1. Phạm vi cố định

- Một CLB, một kho logic; không có đa tổ chức hay nhiều kho.
- Mượn ngay khi thiết bị có thể cấp phát; không đặt trước khung giờ tương lai, không hỗ trợ nhiều thiết bị trong một yêu cầu.
- Không tự động gia hạn, phạt tiền, thanh toán, email, notification center, chat, upload file, QR, AI hoặc realtime.
- Không đăng ký công khai; tài khoản do admin cấp. Admin bootstrap qua seed/config, không có UI quản lý tài khoản admin.
- Không xóa cứng dữ liệu nghiệp vụ, không cho chỉnh sửa lượt mượn đã gửi; hủy và gửi lại nếu cần.
- Không xây thêm tính năng ngoài phạm vi nếu chưa được duyệt.

## 2. Technology stack

| Lớp | Công nghệ | Mục đích |
|---|---|---|
| Runtime | Node.js 24 LTS, npm | Runtime và tooling; lockfile |
| FE | React 19, JavaScript ES modules, JSX, HTML5 | Component-based UI; không dùng TypeScript |
| Build | Vite | Dev server, bundling |
| UI | Tailwind CSS 4 + custom design tokens | Responsive, UI riêng, không dùng Bootstrap song song |
| Icons | lucide-react | Bộ icon đồng nhất |
| Routing | React Router 7 | Routes và protected layouts |
| Client state | React Context (auth), useState/useReducer | State UI, form và filter |
| Server state | TanStack Query 5 | Cache, loading/error, invalidate queries sau mutation |
| HTTP | Native Fetch API | API client dùng chung; credentials same-origin |
| Charts | Chart.js + react-chartjs-2 | Biểu đồ dashboard có dữ liệu thật |
| BE | Express 5, JavaScript ESM | REST API, middleware, static frontend |
| Database | MySQL 8.4 LTS, InnoDB, utf8mb4 | ACID, FK, row locks |
| ORM | Sequelize 6 + mysql2 | Model, query, transaction |
| Migration/seed | sequelize-cli | Migration rõ thứ tự, schema versioning |
| Validation | Zod | Validate path/query/body; strict object |
| Authentication | express-session, express-mysql-session, bcrypt | Server-side session, cookie HttpOnly |
| Security | Helmet, express-rate-limit, CSRF synchronizer token | Same-origin security |
| Logging | Winston | Structured logs, request ID |
| API docs | OpenAPI 3.0, swagger-ui-express | API contract, Swagger UI |
| Tests | Vitest, React Testing Library, jsdom, Supertest, Playwright | Unit, component, integration, E2E |
| Quality | ESLint, Prettier | Code convention |
| Delivery | Docker, Docker Compose, GitHub Actions | Local demo và CI |

Chọn phiên bản package chính xác tương thích khi setup, commit lockfile, dùng npm ci. Backend ESM; migration/seed/CLI config có thể dùng CommonJS riêng. Không thêm Redux, Axios, Redis, Kafka, Kubernetes hoặc microservices. Context chỉ lưu auth/UI state, không copy server data vào Context; TanStack Query quản lý server state.

## 3. Kiến trúc và tổ chức mã nguồn

**Layered Monolith (MVC-inspired REST API + React View).** MVC phân chia trách nhiệm code; microservices phân chia đơn vị triển khai, không phải hai khái niệm đối lập. GearLoan chỉ cần một backend, một database; không có lợi ích thực tế khi tách user, equipment và loan thành service độc lập.

```mermaid
flowchart TD
    B[Browser / React SPA] -->|Same-origin HTTP JSON| R[Express Router + Middleware]
    R --> C[Controllers]
    C --> S[Services: authorization + business rules]
    S --> P[Repositories / Sequelize models]
    P --> D[(MySQL)]
    R --> D
    R -->|Static build| B
```

Router/middleware: session, request ID, validation, role gate. Controller: chuyển request sang service, map response DTO, HTTP status. Service: authorization theo ownership, state transition, transaction, điều kiện nghiệp vụ. Repository: query và row lock; nhận transaction từ service; không tự quyết định nghiệp vụ. Model: mapping schema. React: form, components, query hooks; không coi UI permission là bảo mật thực sự. Không cần tạo generic base repository/controller; chỉ tách module có trách nhiệm thật.

```text
GearLoan/
  frontend/
    src/
      app/                 # router, providers, layouts
      features/
        auth/
        dashboard/
        equipment/
        loans/
        administration/
      components/          # Button, Dialog, Table, Badge, EmptyState
      lib/                 # api client, date format, query keys
      styles/              # Tailwind, design tokens
      main.jsx
    tests/
  backend/
    src/
      app.js               # createApp, no listen in tests
      server.js            # startup/shutdown
      config/
      middleware/
      modules/
        auth/
        users/
        categories/
        equipment/
        loans/
        dashboard/
      models/              # Sequelize models and associations
      common/              # AppError, response helpers, logger
    database/
      migrations/
      seeders/
    tests/
  e2e/
  docs/
    blueprint.md
    architecture.md
    openapi.yaml
    debugging.md
    screenshots/
  scripts/
  .github/workflows/ci.yml
  compose.yaml
  Dockerfile
  .env.example
  package.json             # npm workspaces, scripts
  package-lock.json
  README.md
```

Dev: Vite proxy `/api` tới Express. Production: Express serve React dist và REST API cùng origin; SPA fallback chỉ cho GET HTML không thuộc `/api`. API unknown trả JSON 404; static assets thiếu trả 404. Không expose MySQL ra public internet.

## 4. Database schema

### 4.1 Quy ước

- 5 bảng nghiệp vụ: `users`, `categories`, `equipment`, `loans`, `loan_events`; thêm bảng hạ tầng `sessions`.
- IDs dùng INT UNSIGNED AUTO_INCREMENT. FK cùng kiểu với PK, ON DELETE RESTRICT, ON UPDATE RESTRICT; không xóa cứng dữ liệu.
- DB snake_case; DTO JSON camelCase. Không trả password hash.
- DATETIME(3) lưu UTC; Sequelize/MySQL connection timezone UTC. API ISO 8601 UTC; UI dùng giờ Việt Nam (Asia/Ho_Chi_Minh) và ghi rõ múi giờ.
- NOT NULL mặc định, chỉ nullable khi có ý nghĩa. Các bảng không cần timestamps không được ORM tự thêm.
- Enum cho tập giá trị cố định. MySQL strict SQL mode. Unique và index tạo bằng migration, tên rõ ràng.

### 4.2 `users` — tài khoản (6 trường)

| Field | SQL type | Constraints / ý nghĩa |
|---|---|---|
| id | INT UNSIGNED | PK, AUTO_INCREMENT |
| full_name | VARCHAR(100) | Tên hiển thị |
| email | VARCHAR(254) | UNIQUE, trim và lowercase trước khi lưu |
| password_hash | VARCHAR(255) | bcrypt hash |
| role | ENUM('ADMIN','MEMBER') | DEFAULT MEMBER |
| is_active | BOOLEAN | DEFAULT TRUE; disable thay vì delete |

Không cần phone, avatar, username, token, department hoặc role_id. Chỉ dùng email để đăng nhập. Admin tạo/sửa member; không cho cập nhật role qua API, không cho disable admin qua API. Disable member khi không còn PENDING/APPROVED/BORROWED; session cũ bị vô hiệu do đọc trạng thái user mỗi request.

### 4.3 `categories` — danh mục (2 trường)

| Field | SQL type | Constraints / ý nghĩa |
|---|---|---|
| id | INT UNSIGNED | PK, AUTO_INCREMENT |
| name | VARCHAR(80) | UNIQUE, trim, không rỗng |

Cho tạo và đổi tên; không xóa danh mục trong v1, không cần description, slug hay is_active. Category name unique case-insensitive.

### 4.4 `equipment` — thiết bị vật lý (5 trường)

| Field | SQL type | Constraints / ý nghĩa |
|---|---|---|
| id | INT UNSIGNED | PK, AUTO_INCREMENT |
| category_id | INT UNSIGNED | FK categories.id |
| asset_code | VARCHAR(40) | UNIQUE, uppercase, bất biến sau tạo |
| name | VARCHAR(120) | Tên thiết bị |
| operational_status | ENUM('READY','MAINTENANCE','RETIRED') | DEFAULT READY; tình trạng vật lý |

`operational_status` không phải tình trạng mượn. Không lưu AVAILABLE/BORROWED tại bảng này. Availability được tính theo trạng thái vận hành và loan đang giữ thiết bị:

| Điều kiện | availability (DTO, không lưu DB) |
|---|---|
| operational_status = RETIRED | RETIRED |
| operational_status = MAINTENANCE | MAINTENANCE |
| READY + loan APPROVED | RESERVED |
| READY + loan BORROWED | BORROWED |
| READY + không có hai loại loan trên | AVAILABLE |

Không lưu quantity, current_borrower_id, category_name, is_available, next_due_at. `asset_code` định danh vật lý; tên được phép cập nhật và history hiển thị tên hiện tại. Không cần snapshot tên ở v1.

### 4.5 `loans` — yêu cầu và lượt mượn (7 trường nghiệp vụ + 1 cột kỹ thuật)

| Field | SQL type | Constraints / ý nghĩa |
|---|---|---|
| id | INT UNSIGNED | PK, AUTO_INCREMENT |
| equipment_id | INT UNSIGNED | FK equipment.id |
| borrower_id | INT UNSIGNED | FK users.id |
| purpose | VARCHAR(300) | Lý do mượn |
| due_at | DATETIME(3) | Hạn trả do member chọn khi gửi yêu cầu |
| status | ENUM('PENDING','APPROVED','BORROWED','RETURNED','REJECTED','CANCELLED') | DEFAULT PENDING |
| created_at | DATETIME(3) | Thời điểm gửi yêu cầu, server-generated |
| active_equipment_id | INT UNSIGNED GENERATED ALWAYS AS (...) STORED | UNIQUE, nullable; chỉ là guard kỹ thuật |

Generated expression: `CASE WHEN status IN ('APPROVED','BORROWED') THEN equipment_id ELSE NULL END`.

Unique index `uq_loans_active_equipment` bảo đảm không có hai lượt được giữ/bàn giao cùng thiết bị, ngay cả khi lỗi ở application layer. MySQL cho phép nhiều NULL trong unique index. Không cho API ghi hoặc expose cột generated. Nếu Sequelize model không map cột này thì vẫn tạo bằng SQL migration; không dùng sequelize.sync để thay thế migration.

CHECK `due_at > created_at`. Hạn trả phải ở tương lai và tối đa 14 ngày từ khi tạo (service validation). Không lưu `is_overdue`, `days_overdue`, `loan_code`, `equipment_name`, `borrower_name`, `approved_by`, `approved_at`, `checked_out_at`, `returned_at` tại loans; các mốc/actor phát sinh đọc từ event. `GL-000123` là display code format từ id (không cắt bớt ID dài).

### 4.6 `loan_events` — lịch sử xử lý (6 trường)

| Field | SQL type | Constraints / ý nghĩa |
|---|---|---|
| id | INT UNSIGNED | PK, AUTO_INCREMENT |
| loan_id | INT UNSIGNED | FK loans.id |
| actor_id | INT UNSIGNED | FK users.id |
| action | ENUM('APPROVE','REJECT','CANCEL','CHECK_OUT','RETURN_GOOD','RETURN_DAMAGED') | Hành động đã commit |
| note | VARCHAR(500) | NULL; bắt buộc đối với REJECT, RETURN_DAMAGED |
| created_at | DATETIME(3) | Thời điểm hành động, server-generated |

Append-only, không edit/delete API. Event không lưu `from_status`, `to_status`, actor name hoặc condition riêng vì action đã xác định kết quả. REQUESTED hiển thị từ loans.created_at + borrower_id, không tạo event trùng. `RETURN_GOOD`/`RETURN_DAMAGED` thể hiện kết quả kiểm tra khi nhận lại; không cần cột return_condition trong loans. API có thể chiếu `checkedOutAt`, `returnedAt`, `returnCondition` từ event bằng JOIN/subquery có index; không gọi query theo từng row.

### 4.7 `sessions` — hạ tầng auth

Session store do express-mysql-session quản lý: `session_id` PK, `expires`, `data`. Tạo qua migration theo schema chính xác của phiên bản package được pin, disable auto-create trong production; index expiry nếu hữu ích. Session lưu userId, CSRF token và credential fingerprint (xem mục 8), không lưu password/hash.

### 4.8 ERD

```mermaid
erDiagram
    USERS ||--o{ LOANS : borrows
    USERS ||--o{ LOAN_EVENTS : performs
    CATEGORIES ||--o{ EQUIPMENT : groups
    EQUIPMENT ||--o{ LOANS : has
    LOANS ||--o{ LOAN_EVENTS : records
    USERS {
      int id PK
      string full_name
      string email UK
      string password_hash
      string role
      boolean is_active
    }
    CATEGORIES {
      int id PK
      string name UK
    }
    EQUIPMENT {
      int id PK
      int category_id FK
      string asset_code UK
      string name
      string operational_status
    }
    LOANS {
      int id PK
      int equipment_id FK
      int borrower_id FK
      string purpose
      datetime due_at
      string status
      datetime created_at
      int active_equipment_id UK
    }
    LOAN_EVENTS {
      int id PK
      int loan_id FK
      int actor_id FK
      string action
      string note
      datetime created_at
    }
```

### 4.9 Index và tính nhất quán

- `users(email)` unique; `categories(name)` unique; `equipment(asset_code)` unique.
- `equipment(category_id, operational_status)`; `loans(borrower_id, status, created_at)`; `loans(equipment_id, status)`; `loans(status, due_at)`; `loans(created_at, id)`; unique active equipment guard.
- `loan_events(loan_id, created_at, id)`; index FK actor_id theo yêu cầu InnoDB. Không tạo trùng index FK với composite có cùng leading column. Kiểm tra EXPLAIN cho list/dashboard, không thêm index mọi field.
- Current status và event history là hai trách nhiệm khác nhau: status phục vụ query và concurrency; event phục vụ audit. Mọi mutation state phải cập nhật cả hai trong một transaction. Không có timestamp hay flag tính sẵn trùng nghiệp vụ.
- 26 trường nghiệp vụ chính (6+2+5+7+6 = 26), một generated guard và 3 trường session. Không thêm field chỉ để trang trí.

## 5. Business rules

### 5.1 Loan lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> APPROVED : approve
    PENDING --> REJECTED : reject
    PENDING --> CANCELLED : cancel
    APPROVED --> BORROWED : check out
    APPROVED --> CANCELLED : cancel
    BORROWED --> RETURNED : return good or damaged
    RETURNED --> [*]
    REJECTED --> [*]
    CANCELLED --> [*]
```

`OVERDUE` không phải status. `isOverdue = status === 'BORROWED' && dueAt < now`. APPROVED nhưng quá hạn không được checkout, admin/member hủy để giải phóng reservation; hiển thị cảnh báo `Reservation expired` tính từ dueAt. Không có job tự động hủy. Tại đúng dueAt, chưa tính overdue cho BORROWED; checkout và approval yêu cầu now < dueAt.

| Action | From | To | Actor | Điều kiện / side effect |
|---|---|---|---|---|
| Request | — | PENDING | Member | Active user, READY, chưa có APPROVED/BORROWED; purpose hợp lệ; dueAt tương lai tối đa 14 ngày |
| APPROVE | PENDING | APPROVED | Admin | Member active, READY, không có active loan, chưa đến dueAt |
| REJECT | PENDING | REJECTED | Admin | Note bắt buộc |
| CANCEL | PENDING/APPROVED | CANCELLED | Owner/Admin | Nếu APPROVED thì release reservation |
| CHECK_OUT | APPROVED | BORROWED | Admin | Member active, READY, chưa đến dueAt; giữ reservation |
| RETURN_GOOD | BORROWED | RETURNED | Admin | Release reservation; equipment vẫn READY |
| RETURN_DAMAGED | BORROWED | RETURNED | Admin | Note bắt buộc; release reservation + equipment MAINTENANCE |

Pending requests không giữ thiết bị. Cho phép nhiều member khác nhau gửi yêu cầu PENDING cho cùng thiết bị khi AVAILABLE; không cho cùng member có hai PENDING cùng thiết bị. Admin chỉ approve được một; những pending khác không tự reject, vẫn có thể reject/cancel hoặc approve sau khi thiết bị được trả nếu dueAt còn hợp lệ. UI giải thích rõ quy tắc này. Return overdue vẫn được phép. Không rollback loan đã hoàn tất; thao tác không hợp lệ trả 409.

### 5.2 Thiết bị và tài khoản

- READY -> MAINTENANCE hoặc RETIRED; MAINTENANCE -> READY hoặc RETIRED; RETIRED terminal. Chỉ admin.
- Không chuyển tình trạng khỏi READY khi còn APPROVED/BORROWED; chuyển MAINTENANCE do return damaged là ngoại lệ được thực hiện trong cùng transaction giải phóng loan.
- Không RETIRE thiết bị còn PENDING; admin xử lý chúng trước. MAINTENANCE có thể còn pending nhưng không approve được. Member không thấy RETIRED trong catalog; lịch sử loan của mình vẫn truy cập được, gồm equipment summary.
- Không disable member còn PENDING/APPROVED/BORROWED. Admin xử lý hoặc hủy pending/approved, nhận trả borrowed trước. Không sửa role.
- Không cho public registration; admin cấp password ban đầu. Admin có thể reset password member qua API cập nhật user; session cũ mất hiệu lực (xem security). Không trả hash, không ghi password vào log.

### 5.3 Concurrency và transaction

Mọi mutation loan, thay đổi operational_status và disable user dùng transaction thực MySQL InnoDB; lock order nhất quán `borrower user -> equipment -> loan` khi có cả ba. Với update thiết bị chỉ lock equipment, không lock user; với disable member chỉ lock user, kiểm tra open loan. Không dùng snapshot cũ để quyết định: chọn READ COMMITTED cho transaction nghiệp vụ, kiểm tra sau khi lấy row lock. Đọc id tham chiếu trước transaction chỉ để xác định row cần lock; sau lock đọc lại và xác minh dữ liệu; FK loan immutable.

Approve: khóa borrower, equipment, loan bằng SELECT ... FOR UPDATE; kiểm tra role/active/ownership và state, tìm active loan sau lock, cập nhật status, ghi event, commit. Generated unique guard là backstop. Request duplicate check cũng nằm dưới user + equipment lock. Return damaged: update loan, equipment và event trong một commit. Khi exception rollback toàn bộ. Bắt unique violation guard thành 409 `EQUIPMENT_UNAVAILABLE`; deadlock/lock timeout rollback, có thể retry một lần toàn transaction, nếu vẫn lỗi trả 409 `CONCURRENT_UPDATE` và hướng dẫn tải lại. Không gửi response success trước commit.

Các mutation đều kiểm tra trạng thái hiện tại; double-click disable button ở FE nhưng BE phải tự bảo vệ. Hai request checkout/return đồng thời chỉ một thành công; lần sau 409, không ghi event thừa.

## 6. REST API contract

Base `/api/v1`. JSON UTF-8, API dates ISO 8601 UTC. `Content-Type: application/json` cho mutation có body. Auth cookie same-origin. Header `X-CSRF-Token` bắt buộc với POST/PATCH, kể cả login/logout. Đọc route ownership trên server. Không có DELETE endpoints. ID positive integer, không nhận ID từ body nếu có trong route. Body/query strict, reject unknown fields.

### 6.1 Endpoints (21)

| # | Method / path | Role | Request / kết quả |
|---|---|---|---|
| 1 | GET /auth/csrf | Public | 200 token |
| 2 | POST /auth/login | Public | email, password; 200 user + CSRF token mới |
| 3 | POST /auth/logout | Auth | 204, destroy session |
| 4 | GET /auth/me | Auth | 200 current user |
| 5 | GET /users | Admin | q, isActive, page, limit; chỉ member |
| 6 | POST /users | Admin | fullName, email, password; 201 member |
| 7 | PATCH /users/:id | Admin | fullName?, email?, password?, isActive?; 200 member; target member |
| 8 | GET /categories | Auth | 200 categories sorted name, không phân trang (danh mục nhỏ) |
| 9 | POST /categories | Admin | name; 201 category |
| 10 | PATCH /categories/:id | Admin | name; 200 category |
| 11 | GET /equipment | Auth | q, categoryId, availability, page, limit, sort; member không xem RETIRED |
| 12 | POST /equipment | Admin | categoryId, assetCode, name; 201, READY mặc định |
| 13 | GET /equipment/:id | Auth | 200 equipment; RETIRED chỉ admin |
| 14 | PATCH /equipment/:id | Admin | categoryId?, name?, operationalStatus?; 200 equipment |
| 15 | GET /loans | Auth | q, status, overdue, equipmentId, page, limit, sort; admin thêm borrowerId |
| 16 | POST /loans | Member | equipmentId, purpose, dueAt; 201 loan |
| 17 | GET /loans/:id | Owner/Admin | 200 loan detail |
| 18 | POST /loans/:id/actions | Owner/Admin | action, note?; quyền theo action, 200 updated loan |
| 19 | GET /loans/:id/events | Owner/Admin | 200 ordered history, gồm REQUESTED tổng hợp |
| 20 | GET /dashboard | Auth | 200 role-specific summary |
| 21 | GET /health | Public | 200 DB ready hoặc 503; không leak config |

GET /auth/csrf response: `{ "data": { "csrfToken": "..." } }`. GET /auth/me trả 401 nếu session không hợp lệ. User DTO: `{id, fullName, email, role, isActive}`; member chỉ thấy chính mình. Category DTO: `{id, name}`.

### 6.2 Quy ước response

Success single: `{ "data": { ... } }`; list: `{ "data": [...], "meta": { "page": 1, "limit": 20, "total": 48, "totalPages": 3 } }`. Empty list: data=[], total=0, totalPages=0. Page ngoài phạm vi trả list rỗng. Categories/events là list không pagination: `{ "data": [...] }`. 204 không body. POST tạo resource trả Location header.

Error:

```json
{
  "error": {
    "code": "EQUIPMENT_UNAVAILABLE",
    "message": "This equipment is no longer available.",
    "requestId": "a1b2c3",
    "details": []
  }
}
```

`details` gồm `{field,message}` cho validation; không stack trace. 400 invalid JSON/validation/query; 401 unauthenticated; 403 role denied hoặc CSRF; 404 missing hoặc resource thuộc user khác; 409 state/duplicate conflict; 429 rate limit; 500 unexpected; 503 DB unhealthy cho health. Codes: VALIDATION_ERROR, UNAUTHENTICATED, FORBIDDEN, CSRF_INVALID, NOT_FOUND, DUPLICATE_EMAIL, DUPLICATE_CATEGORY, DUPLICATE_ASSET_CODE, DUPLICATE_PENDING_REQUEST, INVALID_TRANSITION, EQUIPMENT_UNAVAILABLE, ACTIVE_LOAN_EXISTS, MEMBER_HAS_OPEN_LOANS, DUE_DATE_EXPIRED, CONCURRENT_UPDATE, RATE_LIMITED, INTERNAL_ERROR.

### 6.3 List query

- page default 1, limit default 20 max 100, q max 100 chars. Trim, whitelist sort. Bind SQL params, escape LIKE wildcard nếu search literal. Stable ordering với id tie-break.
- Equipment sort: `name`, `-name`, `assetCode`, `-assetCode` (default name). Availability filter nhận AVAILABLE/RESERVED/BORROWED/MAINTENANCE/RETIRED (RETIRED admin only). Search name hoặc asset_code; include category DTO và availability. Dùng JOIN active loan theo generated id hoặc equivalent indexed query; count và filter phải giống nhau.
- Loan sort: `-createdAt` (default), `createdAt`, `dueAt`, `-dueAt`. q search asset code, name, mã GL-xxxx hoặc borrower name (admin only). `status` single enum; `overdue=true` tương đương status BORROWED & dueAt < now; `overdue=false` loại các loan overdue. Cùng request dùng một `now` để query và map DTO. Nếu kết hợp filter, dùng AND. User không được gửi borrowerId nếu member.
- Users sort mặc định fullName + id; q name/email; isActive boolean. Không tự tạo API search riêng cho từng field.

### 6.4 Equipment DTO

```json
{
  "id": 12,
  "assetCode": "CAM-003",
  "name": "Canon EOS Camera",
  "category": { "id": 2, "name": "Camera" },
  "operationalStatus": "READY",
  "availability": "AVAILABLE"
}
```

Không expose borrower identity qua equipment catalog. Admin có thể tìm active loan bằng filter loans. PATCH chỉ chấp nhận 3 field mutable; assetCode không đổi. Name 1–120, code 1–40 uppercase pattern `[A-Z0-9-]+`, categoryId tồn tại; category name 1–80. Trim chuỗi, reject rỗng, null hoặc body rỗng.

### 6.5 Loan create, detail, actions

POST /loans example (dueAt minh họa, phải tạo giá trị tương lai khi chạy):

```json
{
  "equipmentId": 12,
  "purpose": "Record the club workshop",
  "dueAt": "2026-12-05T10:00:00.000Z"
}
```

Server tự xác định borrowerId và PENDING. Purpose 1–300 chars; dueAt ISO có timezone rõ, parse strict valid datetime, > server now, <= now + 14*24h. Reject field borrowerId/status. `createdAt` cùng instant dùng validate dueAt.

Loan DTO:

```json
{
  "id": 31,
  "code": "GL-000031",
  "equipment": { "id": 12, "assetCode": "CAM-003", "name": "Canon EOS Camera" },
  "borrower": { "id": 4, "fullName": "Demo Member" },
  "purpose": "Record the club workshop",
  "status": "BORROWED",
  "dueAt": "2026-12-05T10:00:00.000Z",
  "createdAt": "2026-12-01T03:00:00.000Z",
  "checkedOutAt": "2026-12-01T05:00:00.000Z",
  "returnedAt": null,
  "returnCondition": null,
  "isOverdue": false
}
```

Timestamps checkout/return và returnCondition từ event, nullable trước action. returnCondition = GOOD/DAMAGED khi RETURNED. Không dùng dữ liệu sample cố định trong FE. Detail dùng cùng DTO. Action request:

```json
{ "action": "RETURN_DAMAGED", "note": "Lens cap missing and autofocus fails." }
```

Allowlist action ở bảng 5.1. Note optional 1–500 chars nếu có, required REJECT và RETURN_DAMAGED; reject unknown action. Return endpoint không nhận operationalStatus hay borrowerId. Events response item `{id, action, actor:{id,fullName}, note, createdAt}`; event REQUESTED tổng hợp dùng id dạng `requested-31`, event DB dùng string `event-<id>` để key nhất quán. Sort ascending theo timestamp, REQUESTED trước khi trùng, event id tie-break. Không trả email trong history.

### 6.6 Dashboard

Admin response `data` gồm `equipmentCounts` theo 5 availability (tổng theo thiết bị, không đếm số loan), `loanCounts` theo 6 trạng thái, `overdueCount`, `activeByCategory` (categoryId, name, count; count BORROWED), `recentLoans` tối đa 5 theo createdAt DESC, DTO như list. Member response chỉ `loanCounts` của mình, `overdueCount`, `recentLoans` tối đa 5 và `dueSoon` tối đa 5 BORROWED có now <= dueAt <= now+48h, sort dueAt ASC. Count theo toàn bộ dữ liệu nhìn thấy; không cộng overdue vào total lần hai. Không lưu bảng report. Truy vấn aggregate có GROUP BY; không N+1. Dashboard không nhận filter trong v1.

## 7. Frontend UI/UX

### 7.1 Visual direction

Modern equipment workspace: khác LabFix về layout và phong cách, sử dụng React + Tailwind. Nền sáng, typography rõ, cards gọn, không gradient nặng hoặc quá nhiều animation. Sidebar charcoal/teal, topbar có breadcrumbs và profile menu; desktop content max 1440px, responsive mobile. Font Inter (local assets nếu có license hoặc system stack). Hệ spacing 4/8/12/16/24/32; radius 8–12px, subtle borders, shadow nhẹ.

| Token | Value |
|---|---|
| Background | #F5F7FA |
| Surface | #FFFFFF |
| Sidebar | #172B2A |
| Primary | #0F766E |
| Primary hover | #115E59 |
| Text | #172B35 |
| Muted | #536575 |
| Border | #DCE4E8 |
| Success | #166534 |
| Warning | #92400E |
| Danger | #B42318 |
| Info | #1D4ED8 |

Status badges có chữ và icon, không chỉ màu: AVAILABLE / RETURNED green; PENDING / RESERVED amber; APPROVED / BORROWED blue; OVERDUE red secondary badge; MAINTENANCE amber, RETIRED/CANCELLED gray; REJECTED red. Contrast WCAG AA cho text, focus visible, keyboard accessible, label + error liên kết input. Dialog focus trap/Escape/return focus; dùng native dialog hoặc component accessible, không tự viết ARIA thiếu.

### 7.2 Routes và màn hình

| Route | Role | UI |
|---|---|---|
| /login | Guest | Centered card hoặc split layout, logo, email/password, show password, inline validation |
| / | Auth | Dashboard role-specific |
| /equipment | Auth | Catalog dạng card grid cho member; admin table với search/filter và create/edit |
| /equipment/:id | Auth | Detail, category, asset code, availability; Request button khi AVAILABLE |
| /loans | Auth | My loans (member) / Loan management (admin); filters, pagination, overdue badge |
| /loans/new?equipmentId=12 | Member | Form chọn thiết bị available, purpose, due date/time, review trước gửi |
| /loans/:id | Auth | Detail, state, due date, action buttons, timeline |
| /admin/categories | Admin | Table danh mục và create/edit dialog |
| /admin/users | Admin | Member table, create/edit/disable/reset password dialog |
| * | — | 404 page với link home |

Sidebar member: Overview, Equipment, My loans. Admin: Overview, Equipment, Loans, Categories, Members. Header user menu: name/role, logout. Không link đến route chưa triển khai. Protected route check auth state trước render, redirect login nếu 401, forbidden page nếu sai role. Browser back/refresh hoạt động qua React Router.

### 7.3 Screen behavior

**Admin dashboard:** 4 primary KPI (Available, Reserved, Borrowed, Overdue), clickable filter links tới list; thêm maintenance/retired summary ở equipment breakdown, bar chart active loans by category; recent loans table. Không lặp status count thành hai biểu đồ giống nhau. Member dashboard: Pending, Reserved, Borrowed, Overdue, due soon list và recent loans. Cards phải phản ánh đúng role.

**Equipment catalog:** card có icon theo category, tên, mã, status badge, View/Request. Không dùng ảnh stock ngẫu nhiên; dùng category icon hoặc minh họa SVG local. Filter category/availability/search, clear filters, count result, pagination. Admin table có Asset code, Name, Category, Operational status, Availability, Actions. Create/edit dialog với dropdown category, field validation. Confirmation cho retire.

**Loans list:** table Code, Equipment, Borrower (admin), Status, Due at, Requested at, Action. Member không thấy cột borrower dư. Tab hoặc select status, overdue filter, search debounce ~300ms, stable pagination; lưu filter trong URL search params, reset page khi filter đổi. Mobile chuyển card list, không ép bảng siêu rộng.

**Request form:** select equipment từ API chỉ AVAILABLE (search/pagination nếu cần), hiển thị asset code/category; purpose textarea max length, due datetime-local có timezone label; default now+1 ngày, min now, max now+14 ngày. Convert local time Asia/Ho_Chi_Minh sang UTC một cách explicit (có thể dùng native Intl + helper offset +07:00 cho phạm vi VN); không dùng timezone trình duyệt ngầm. Backend là nguồn kiểm tra cuối cùng. Submit loading, error inline, thành công chuyển detail. Nếu thiết bị vừa được giữ, 409 hiển thị thông báo, invalidate catalog, cho chọn lại.

**Loan detail:** header GL code + status + secondary overdue; 2 cột desktop: summary và timeline; due date, purpose, borrower, equipment link (retired member dùng text). Action buttons theo state + role; confirm approve/checkout/cancel; reject dialog bắt note; return dialog chọn Good/Damaged, note bắt buộc damaged. Không update status optimistic cho mutation nghiệp vụ; chờ server commit, invalidate detail/history/list/dashboard/equipment queries. 409 hiển thị stale warning và refetch.

**Mọi màn hình:** loading skeleton, empty state có CTA phù hợp, no-results khác empty database, API failure + Retry, form disabled khi submitting, toast success/error accessible; không để placeholder, mock data, button chết. Không dùng dangerouslySetInnerHTML cho dữ liệu user. React lists key = id, không dùng index. Chart có text summary; cleanup chart instances. Time format en-GB, Asia/Ho_Chi_Minh; overdue refresh khi focus hoặc timer nhẹ (không cần realtime), query cache stale ~30s cho list; backend kiểm tra khi action.

## 8. Security, authentication, validation, logging

- Same-origin cookie `gearloan.sid`, HttpOnly, SameSite=Lax, Secure production HTTPS, maxAge 8h; secret từ env, không commit. `saveUninitialized:false`, `resave:false`; trust proxy chỉ đúng topology. Session regenerate khi login, destroy logout, rotate CSRF token sau regenerate. CSRF token random, timing-safe compare, validate tất cả mutation; fetch client refresh token khi login/session thay đổi. No permissive CORS.
- Password bcrypt cost 12 (benchmark), min 10 chars, max 72 UTF-8 bytes; không trim password. Login generic invalid credentials, limit attempts theo IP và normalized email, thêm global rate limit. Email normalize, validate format. Admin-created member password không hiển thị lại. Khi login, lưu credential fingerprint = HMAC-SHA256(SESSION_SECRET, password_hash đã dùng xác minh) trong server-side session; mỗi request đọc user hiện tại và timing-safe compare fingerprint với giá trị tính lại. Khi admin reset password, hash mới làm session cũ mất hiệu lực (401, destroy session); không cần scan session JSON hoặc thêm token version column. Login đồng thời với reset dùng fingerprint của hash thực sự đã xác minh, nên session tạo từ mật khẩu cũ không còn sử dụng được sau reset. Không log fingerprint.
- Authorization tại server theo role + ownership; user role không lấy từ body. Auth middleware không cache role/isActive quá request. Password update chỉ admin cho member. Member read loan của người khác trả 404, role forbidden endpoint trả 403.
- Helmet CSP cho frontend build, không nới toàn bộ policy chỉ vì Swagger; Swagger chỉ bật dev hoặc môi trường được bảo vệ. Request size limit 32KB JSON. Centralized error middleware bắt lỗi Sequelize và Zod; no stack trace production.
- Winston JSON logs: requestId, method, route, status, durationMs, userId nếu có, errorCode; không log cookie, password, CSRF token, purpose/note mặc định. Request ID UUID generated server, header X-Request-Id. Loan events là lịch sử nghiệp vụ, không thay thế application logs; không tạo audit table toàn hệ thống.

## 9. Testing và debugging

Unit tests pure business logic: transition allowlist, role permission, availability derivation, dueAt parsing/range, overdue boundary, display code, input validation. FE component tests: form invalid, API error, loading/empty, stable key sau filtering, disabled submit, action permission; TanStack Query wrapper per test, mock fetch ở boundary.

| Integration scenario (MySQL thật) | Expected |
|---|---|
| Login, CSRF, logout, disabled member | 200/403/204/401 đúng contract |
| Member đọc loan của người khác hoặc dùng admin API | 404/403 |
| Create invalid dueAt, unknown field, retired/maintenance | 400/409, không ghi loan |
| Cùng member gửi 2 pending đồng thời | Một 201, một 409 |
| Hai member pending cùng equipment, admin approve đồng thời | Một 200, một 409, đúng một active loan |
| Approve / checkout khi dueAt đã đến | 409 |
| Double checkout / return đồng thời | Chỉ một action commit và một event |
| Approve rồi cancel | Equipment AVAILABLE, history đúng |
| Return damaged | Loan RETURNED + equipment MAINTENANCE + event atomic |
| Gây lỗi ghi event có kiểm soát | Rollback loan và equipment |
| Retire khi còn pending hoặc active loan | 409 |
| Disable member có open loan | 409 |
| Reset password, session cũ truy cập | 401 |
| Filter availability và overdue đúng biên | List/count/dashboard nhất quán |
| Invalid FK/duplicate code, email, category | 400 hoặc 409 theo contract |
| Direct DB insert hai active loan cùng equipment | Unique guard từ chối |

E2E Playwright Chromium, viewport desktop/mobile: member login, browse/filter, request; admin approve, checkout, return damaged; member xem timeline; kiểm tra maintenance trong catalog, admin reset READY; cancel/reject flows; authorization và refresh. Dữ liệu seed/test độc lập, không phụ thuộc thứ tự test, integration concurrency dùng connections riêng. Không SQLite thay MySQL cho các test lock/constraint. Test clock injectable hoặc freeze cho date tests. Coverage target tham khảo >=80% statements/branches ở loan rules/helpers quan trọng, không tạo test vô nghĩa chỉ đạt số.

Debugging docs: ghi ít nhất 3 lỗi hoặc bài thực hành tái hiện rõ là bài thực hành, không bịa lỗi đã gặp. Format symptom -> reproduction -> DevTools breakpoint/Network/log evidence -> root cause -> fix -> regression test. Gợi ý: stale query cache sau return; sai timezone khi gửi dueAt; approve trùng vì race condition; lọc list rồi thao tác nhầm khi key dùng index. Thực hành trên branch từ phiên bản cũ hoặc test fixture; không merge lỗi cố ý vào main. README link issue/commit có thật. Đây là cách thể hiện đọc hiểu codebase và debugging theo JD.

## 10. Docker, CI và vận hành

- Một repository độc lập, npm workspaces FE/BE, root scripts `dev`, `build`, `lint`, `format:check`, `test:unit`, `test:integration`, `test:e2e`, `db:migrate`, `db:seed`.
- Docker multi-stage build React dist, production app chạy non-root, chỉ install runtime deps; migration service riêng với CLI dev deps cần thiết. Compose: db (MySQL volume + healthcheck), migrate (one-shot), app (depends on successful migrate). Dev port Vite 5173, API 8080, MySQL host bind localhost 3307 nếu cần; production chỉ expose app. Không tự sync schema. Health kiểm tra DB SELECT 1.
- `.env.example`: NODE_ENV, PORT, DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, MYSQL_ROOT_PASSWORD (local only), SESSION_SECRET, DEMO_PASSWORD, ENABLE_API_DOCS. Script setup-env generate secrets local, preserve existing env, không log secret. `.env`, `.env.test` gitignore. Seed idempotent không reset dữ liệu người dùng. Seed chỉ dev/demo: admin + 2 member, 4–6 categories, ~15 equipment, loan states đủ demo, dates tương đối theo now; events nhất quán, overdue example, không tạo hơn một active loan mỗi equipment. Không hardcode password công khai production.
- GitHub Actions push main + pull_request: npm ci -> lint -> format check -> unit -> MySQL service ready -> migrate isolated test DB -> integration -> build -> Playwright E2E -> Docker build smoke test. Test DB name riêng `gearloan_test`; script reset phải fail nếu không đúng tên test. Upload Playwright report khi fail (không secrets). CI không skip test lỗi. CD chỉ khi có hosting và secrets được cấu hình; không tuyên bố đã deploy nếu chỉ CI. README demo local đủ dùng.

## 11. Thứ tự thực hiện và nghiệm thu

| Phase | Nội dung | Exit criteria |
|---|---|---|
| 1 | Init repo, workspaces, Vite/React, Express, schema, migrations, seed | Build và migration chạy; ERD khớp DB |
| 2 | Auth, session/CSRF, role, member/category management | Login 2 role, security tests pass |
| 3 | Equipment CRUD giới hạn, catalog và availability | Search/filter/pagination, status rules pass |
| 4 | Loan request, approve/reject/cancel/checkout/return, events | Transaction, concurrency, overdue tests pass |
| 5 | Dashboard, UI/UX polish và responsive | Dữ liệu thật, mọi action hoạt động, không placeholder |
| 6 | OpenAPI, testing, Docker, CI, docs | Fresh clone run, CI pass, screenshots thật |

Definition of Done:
- [ ] Tất cả 21 endpoints đúng OpenAPI, role/ownership enforced; không tạo endpoint ngoài scope tùy ý.
- [ ] 5 bảng nghiệp vụ + sessions, migration có constraint, generated guard, không field thừa.
- [ ] Hai luồng role hoàn chỉnh, state machine và timeline chính xác, không double borrowing/return.
- [ ] React JSX JavaScript (không TS), responsive desktop/mobile, loading/error/empty, keyboard focus.
- [ ] Dashboard tính từ dữ liệu thật; không mock production.
- [ ] Unit/component/integration/E2E pass, test concurrency MySQL thật.
- [ ] ESLint, Prettier, CI pass; Docker compose fresh clone run được.
- [ ] README tiếng Anh: problem, features, role demo, architecture, setup, tests, limitations; ảnh screenshot thật.
- [ ] docs/openapi.yaml, architecture/ERD, debugging notes đủ; không cần bộ tài liệu enterprise dài.
- [ ] Báo cáo cuối: chức năng đã hoàn thành, lệnh test và kết quả thực tế, lỗi/giới hạn còn tồn tại, không giả lập kết quả PASS.

## 12. Giá trị đối với Bosch JD và khác biệt LabFix

| JD | GearLoan evidence |
|---|---|
| JavaScript & HTML | JSX semantic HTML, ES modules, arrays/objects, async/await, Fetch |
| Debugging | React DevTools, Chrome Network, structured logs, regression tests |
| Analytical/problem solving | State machine, due date, concurrent approval, availability derivation |
| Attention to detail | Validation, timezone boundary, error states, permissions, tests |
| Existing codebases | Refactor có kiểm thử, issue và commit thật; tự đọc và sửa module |
| Coding standards | ESLint, Prettier, module boundaries, consistent API |
| Web development | Full-stack React, Express, MySQL |
| Agile/CI/CD training readiness | Backlog phases, GitHub issues/PR, automated checks |

LabFix README mô tả vanilla JS/Bootstrap, incident workflow và technician claim lock. GearLoan chủ động bổ sung React, Tailwind, server-state cache, lifecycle mượn trả, date/time và database uniqueness guard. Giữ Express/MySQL/Sequelize/session/Docker/CI để giảm thời gian học công cụ không cần thiết. Không clone LabFix rồi đổi tên entity; repo, UI, business rules và tests riêng. Nguồn tham chiếu: https://github.com/BuiTrongKhang0911/LabFix/blob/main/README.md (chỉ đọc README, không audit toàn bộ source/test).

**Instruction to implementer:** Build according to this blueprint, maintain JavaScript throughout, do not add unrequested dependencies/features, keep schema lean, document any justified deviation, execute actual checks and report real results. Do not mark incomplete work as done.
