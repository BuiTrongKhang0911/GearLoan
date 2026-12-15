/* global __VU, __ITER */
import http from "k6/http";
import { Trend, Rate, Counter } from "k6/metrics";

const { vus, cookie, csrf, ids, root, iterations } = JSON.parse("__CONFIG__");
export const options = {
  scenarios: {
    mix: { executor: "per-vu-iterations", vus, iterations, maxDuration: "15m" },
  },
  summaryTrendStats: ["med", "p(95)", "p(99)"],
};

const paths = {
  list: "loans",
  search: "loans?q=Canon",
  filter: "loans?status=RETURNED",
  dashboard: "dashboard",
  reject: null,
};
const timings = Object.fromEntries(
  Object.keys(paths).map((name) => [name, new Trend(name, true)]),
);
const unexpected = new Rate("unexpected");
const conflicts = new Counter("conflicts");
const rateLimited = new Counter("rate_limited");

export default function () {
  const headers = {
    Cookie: cookie,
    "X-CSRF-Token": csrf,
    "Content-Type": "application/json",
    "X-Forwarded-For": "10.2." + vus + "." + __VU,
  };
  for (const [name, path] of Object.entries(paths)) {
    const response = path
      ? http.get(root + path, { headers })
      : http.post(
          root + "loans/" + ids[(__VU - 1) * iterations + __ITER] + "/actions",
          JSON.stringify({ action: "REJECT", note: "Benchmark" }),
          { headers },
        );
    timings[name].add(response.timings.duration);
    unexpected.add(response.status !== 200);
    conflicts.add(response.status === 409 ? 1 : 0);
    rateLimited.add(response.status === 429 ? 1 : 0);
  }
}

export function handleSummary({ metrics }) {
  const names = [
    ...Object.keys(paths),
    "http_req_duration",
    "http_reqs",
    "unexpected",
    "conflicts",
    "rate_limited",
  ];
  return {
    stdout: JSON.stringify(
      Object.fromEntries(names.map((name) => [name, metrics[name].values])),
    ),
  };
}
