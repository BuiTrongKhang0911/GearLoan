# GearLoan performance baseline

Measured on 15 December 2026 (Asia/Saigon) against application commit fd91e4c. See the [reproduction steps](../benchmarks/README.md) and [environment record](../benchmarks/results/environment.json).

- Windows, Intel Core i5-12450H, 12 logical CPUs, 16 GiB RAM
- Node 24.19.0, MySQL 8.4.13 in Docker Desktop, k6 1.5.0 on Windows
- Lighthouse 13.8.0, headless Chrome 159.0.0.0, mobile throttling

The application, database, load generator and browser shared a workstation. Other desktop processes were active. k6 ran three iterations per VU and one run per matrix cell. The sizes and VU levels run in ascending order. The 10,000-loan run at 10 VUs includes a slow tail on list requests, which remains in the percentiles and throughput. The 100,000-loan run at 50 VUs also had a higher P95 than the run at 100 VUs. The short, sequential runs include that variability. P99 describes the observed samples. An optimized comparison is pending.

## Loan contention

| Concurrent requests | Bursts | Successes | Expected 409s | Request (ms) | Approve (ms) | Checkout (ms) | Return (ms) |
| ------------------- | ------ | --------- | ------------- | ------------ | ------------ | ------------- | ----------- |
| 10                  | 12     | 12        | 108           | 105          | 93           | 77            | 85          |
| 50                  | 12     | 12        | 588           | 340          | 277          | 301           | 300         |
| 100                 | 12     | 12        | 1188          | 761          | 726          | 739           | 713         |

The last four columns show median wall-clock time for a full burst. Each burst committed exactly once and the MySQL loan states and action history matched the expected result. The 409s were duplicate pending requests, unavailable equipment at approval, or invalid repeated transitions after checkout or return. See the [36 burst records](../benchmarks/results/concurrency.json).

## Authenticated API load

| Loans   | VUs | Requests | P50 (ms) | P95 (ms) | P99 (ms) | Requests/s | Unexpected errors | Consistency violations |
| ------- | --- | -------- | -------- | -------- | -------- | ---------- | ----------------- | ---------------------- |
| 1,000   | 10  | 150      | 44.0     | 78.5     | 104.6    | 183.2      | 0.00%             | 0                      |
| 1,000   | 50  | 750      | 165.0    | 251.8    | 310.0    | 266.0      | 0.00%             | 0                      |
| 1,000   | 100 | 1,500    | 467.2    | 698.5    | 752.0    | 205.1      | 0.00%             | 0                      |
| 10,000  | 10  | 150      | 299.6    | 33630.3  | 33976.9  | 3.9        | 0.00%             | 0                      |
| 10,000  | 50  | 750      | 1319.1   | 2485.2   | 2772.9   | 35.3       | 0.00%             | 0                      |
| 10,000  | 100 | 1,500    | 2266.7   | 4222.3   | 4773.9   | 41.5       | 0.00%             | 0                      |
| 100,000 | 10  | 150      | 2280.2   | 4382.3   | 4789.4   | 3.9        | 0.00%             | 0                      |
| 100,000 | 50  | 750      | 11480.5  | 22825.8  | 25912.5  | 4.5        | 0.00%             | 0                      |
| 100,000 | 100 | 1,500    | 2911.7   | 7230.2   | 7373.5   | 28.3       | 0.00%             | 0                      |

At 100,000 loans and 100 VUs, the measurements by endpoint were as follows.

| Operation | P50 (ms) | P95 (ms) | P99 (ms) |
| --------- | -------- | -------- | -------- |
| list      | 3575.5   | 6279.6   | 6625.2   |
| search    | 6953.1   | 7373.7   | 7460.4   |
| filter    | 4802.9   | 6986.9   | 7213.8   |
| dashboard | 1571.2   | 2447.1   | 2551.9   |
| reject    | 721.8    | 872.9    | 1603.9   |

The read endpoints and reject action returned HTTP 200 throughout this workload. MySQL recorded one rejection event per updated loan. The [k6 reports](../benchmarks/results) include conflict and rate-limit counters.

## MySQL execution plans

Median root iterator time for three executions of each count query, in milliseconds.

| Loans   | List   | Search | Status filter |
| ------- | ------ | ------ | ------------- |
| 1,000   | 1.64   | 1.71   | 0.28          |
| 10,000  | 14.40  | 16.20  | 4.64          |
| 100,000 | 145.00 | 163.00 | 48.80         |

The search count uses a substring predicate across equipment and borrower fields. At 100,000 loans, the plan visits loan rows and evaluates the predicate on joined records. SQL timings cover the count query on its own. API latency also includes other application and database work under concurrency. See the [MySQL plans](../benchmarks/results) for row counts and index usage.

## Lighthouse

Medians of three accepted runs on each authenticated route using the production frontend build.

| Page              | Performance | Accessibility | Best practices | LCP (s) | CLS   | TBT (ms) |
| ----------------- | ----------- | ------------- | -------------- | ------- | ----- | -------- |
| Dashboard         | 88          | 100           | 96             | 3.89    | 0.000 | 72       |
| Equipment catalog | 100         | 100           | 96             | 0.91    | 0.000 | 6        |
| Loan list         | 100         | 100           | 96             | 0.91    | 0.000 | 3        |

Lighthouse started each run with a fresh Chrome profile. Runs with a missing navigation trace were retried. See the [per-run metrics](../benchmarks/results/frontend.json).

## Coverage and authorization

| Metric     | Covered | Total | Coverage |
| ---------- | ------- | ----- | -------- |
| Lines      | 414     | 854   | 48.47%   |
| Branches   | 191     | 680   | 28.08%   |
| Functions  | 114     | 306   | 37.25%   |
| Statements | 441     | 920   | 47.93%   |

All 19 Vitest tests passed. The integration suite verifies ownership, admin permissions, CSRF, session invalidation and rollback when writing history fails. Playwright E2E and active security scans are outside this baseline. See [coverage by file](../benchmarks/results/coverage.json).
