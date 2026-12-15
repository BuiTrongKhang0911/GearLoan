# GearLoan

GearLoan is a lending workspace for a student club. Members request a specific piece of equipment, and administrators approve requests, hand items over, and record their condition when they come back.

![GearLoan admin dashboard with inventory, current loans, overdue returns, and a category chart](docs/screenshots/overview.png)

## Features

- **Members** browse the [equipment catalog](docs/screenshots/equipment.png), request an available item, review their return time in Vietnam time, and see the status and history of their own loans.
- **Administrators** manage members, categories, and equipment. They approve or reject requests, check out equipment, and record returns in good or damaged condition.
- **Inventory availability** changes with loan activity. Approval reserves the item. A damaged return releases the reservation and moves the item into maintenance in the same transaction.
- **Concurrent requests** are supported. Pending requests can coexist for one item. A MySQL row lock and a unique generated index protect the single active reservation or checkout.

## Run the demo

Requires Node.js 24 and Docker Compose. Run these commands from the project root.

```sh
node scripts/setup-env.cjs
docker compose up -d --build --wait
docker compose run --rm migrate npm run db:seed
```

Open [localhost:8080](http://localhost:8080), or use the value of `PORT` in your local `.env`. The migration service creates the schema, and the explicit seed command adds three accounts, five categories, fifteen items, and sample loans. The MySQL volume persists when you stop the stack with `docker compose down`.

| Role   | Demo accounts                                   |
| ------ | ----------------------------------------------- |
| Admin  | `admin@gearloan.test`                           |
| Member | `member@gearloan.test`, `member2@gearloan.test` |

Use the value of `DEMO_PASSWORD` in your generated `.env` for each demo account.

### Try a loan

1. Sign in as a member, open **Equipment**, and request an **Available** item. Enter a purpose and return time, review the details, then submit.
2. In a separate browser session, sign in as an admin and open the request from **Loans**. Choose **Approve**, then **Check out**.
3. Select **Record return**, choose **Damaged**, and add a note. Verify the timeline shows the return and the equipment catalog shows **Maintenance**.
4. Use **Edit equipment** to set the item back to **Ready**. It becomes available again once it has no active loan.

## Development

```sh
node scripts/setup-env.cjs
npm ci
docker compose -f compose.yaml -f compose.dev.yaml up -d --wait db
npm run db:migrate
npm run db:seed
npm run dev
```

Vite defaults to port 5173 and proxies `/api` to Express on port 8080. The development Compose file binds MySQL to loopback port 3307. If any of those ports are occupied, set `PORT`, `DB_PORT`, and `VITE_PORT` in `.env` and list the matching browser origins in `APP_ORIGIN`. Stop the Compose app before starting the native API on the same port. When switching between the base Compose stack and the development database configuration, use the same selected files in subsequent commands.

The health endpoint is `GET /api/v1/health`. Set `ENABLE_API_DOCS=true` and restart the development server to use Swagger UI at `/api/docs/`. In Docker, apply the environment change with `docker compose up -d app`.

## Architecture

The React 19 client uses JavaScript, Vite, Tailwind CSS, and TanStack Query. Express serves the API and the compiled client. Sequelize manages MySQL access, with migrations and seed scripts run explicitly. See the [architecture and ERD](docs/architecture.md), [OpenAPI contract](docs/openapi.yaml), [debugging notes](docs/debugging.md), and [blueprint](docs/blueprint.md).

```text
frontend/src/     React routes, features, components, and API client
backend/src/      Express routes, loan rules, services, and Sequelize models
backend/database/ Migrations and demonstration fixtures
backend/tests/    Unit and MySQL integration tests
frontend/tests/   Component tests
e2e/              Desktop and mobile Playwright workflows
docs/             Design, API reference, screenshots, and debugging notes
```

## Verification

From the repository root after `npm ci`:

```sh
npm run lint
npm run format:check
npm run test:unit
docker compose -f compose.yaml -f compose.dev.yaml up -d --wait db
npm run db:test
npm run test:integration
npm run build
npx playwright install chromium
npm run test:e2e
```

Integration and Playwright tests use the `gearloan_test` schema. Create `.env` with the setup script before starting the test database. On Windows, use `npm.cmd` if PowerShell blocks the npm shim, or set `$env:PLAYWRIGHT_CHANNEL = 'msedge'` to use installed Edge for browser tests.

[GitHub Actions](.github/workflows/ci.yml) defines the check and Docker build workflow for pull requests and pushes to `main`.

## Performance baseline

| Area                   | Measured result                                                                 |
| ---------------------- | ------------------------------------------------------------------------------- |
| Loan contention        | 36 bursts at 10, 50 and 100 concurrent requests. One success per burst.         |
| API load               | 7,200 requests across nine k6 runs. P95 7230.2 ms at 100,000 loans and 100 VUs. |
| API integrity          | Zero unexpected errors and zero database consistency violations.                |
| Vitest coverage        | 48.47% lines and 28.08% branches.                                               |
| Lighthouse performance | Dashboard 88, Equipment catalog 100, Loan list 100.                             |

See the [performance report](docs/performance.md) and [benchmark runner](benchmarks/README.md).

## Scope

GearLoan serves one club. A request covers one physical item with a return deadline of up to 14 days. An administrator issues accounts. Members can cancel a pending request or reservation and submit a new request when needed.
