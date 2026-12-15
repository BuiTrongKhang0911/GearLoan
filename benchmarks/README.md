# Reproduce the GearLoan baseline

Run from the repository root with Node 24, Docker and Chrome installed. Use Docker Desktop or set `GEARLOAN_K6_BIN` to the full path to a local k6 1.5.0 binary. On Windows, use `npm.cmd` if PowerShell blocks the npm shim.

```sh
npm ci
npm run benchmark
```

The runner starts a disposable MySQL 8.4 container and binds the database to loopback port 33841. The app listens on loopback port 18441. The runner seeds the demo fixtures, runs coverage and contention checks, audits the compiled UI, then grows the dataset for API and SQL measurements. It removes the benchmark container when the run finishes. Each run writes to [results](results) by default. Set `GEARLOAN_BENCH_RESULTS` to write to a separate directory. The runner needs those two ports free.

## Workloads

- **Contention** uses Supertest with 10, 50 and 100 concurrent HTTP requests, three rounds per level. Each round races duplicate requests by the same member, approvals of different pending loans on one item, checkout and good return. Each burst requires one successful operation and the expected 409 code for all other attempts. It then queries the loans and history tables directly. Pending requests for other members remain valid during the workflow.
- **API** uses an admin session shared by the VUs and three iterations per VU. An iteration lists loans, searches for `Canon`, filters returned loans, loads the dashboard and rejects a unique pending loan. The benchmark verifies one rejection event per loan in MySQL. The fixture grows in place to 1,000, 10,000 and 100,000 loans over 15 demo items. Roughly one third of the archive rows are returned and the rest are cancelled. A batch of 480 pending loans is added at each size. Distinct simulated client IPs are scoped to this loopback benchmark. The application rate limiter runs with its original limits. Each write uses a distinct loan, so every 409 in this workload is unexpected.
- **MySQL** captures three `EXPLAIN ANALYZE` executions of the actual loan count queries used by list, search and filter. The plans describe the count query only and omit the page query and session work.
- **Frontend** runs Lighthouse with its default mobile throttling against Vite's production build and the nine-loan demo dataset. The script starts Chrome with a fresh profile for each run, adds the admin session cookie, verifies a successful page API response and runs each route three times.
- **Coverage** includes backend and frontend source files in Vitest's unit and integration projects. Existing integration tests cover ownership, admin-only routes and actions, CSRF, stale sessions, the unique reservation constraint and transaction rollback. Playwright E2E and active security scans are outside this measurement.

The [performance report](../docs/performance.md) summarizes the captured run and its limits.
