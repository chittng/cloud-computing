import { check, sleep } from "k6";
import exec from "k6/execution";
import http from "k6/http";

const api = "http://app:3000/api";
const filters = ["", "pending", "completed"];
const scenarios = {};
const thresholds = { checks: ["rate==1"] };

for (const [index, vus] of [1, 10, 25].entries()) {
  const name = `vu_${vus}`;
  scenarios[name] = {
    executor: "constant-vus",
    vus,
    startTime: `${index * 25}s`,
    duration: "20s",
    gracefulStop: "5s",
  };
  thresholds[`http_reqs{scenario:${name}}`] = ["count>0"];
  thresholds[`http_req_failed{scenario:${name}}`] = ["rate==0"];
  thresholds[`http_req_duration{scenario:${name}}`] = ["p(95)<500"];
}

export const options = {
  scenarios,
  thresholds,
  summaryTrendStats: ["med", "p(95)", "p(99)", "max"],
  maxRedirects: 0,
};

function readJson(response) {
  if (response.status !== 200) return null;
  try {
    return response.json();
  } catch {
    return null;
  }
}

// Authenticate once per demo account. Per-scenario metrics only cover task reads.
export function setup() {
  if (!__ENV.SEED_PASSWORD) exec.test.abort("Cần đặt SEED_PASSWORD trong .env.");
  return ["alice", "bob"].map((name) => {
    const email = `${name}.seed@example.test`;
    const login = http.post(
      `${api}/auth/login`,
      JSON.stringify({ email, password: __ENV.SEED_PASSWORD }),
      { headers: { "Content-Type": "application/json" }, timeout: "5s" },
    );
    const token = readJson(login)?.accessToken;
    if (!token) {
      exec.test.abort(`Đăng nhập ${name} thất bại. Kiểm tra dữ liệu mẫu và SEED_PASSWORD.`);
    }
    const headers = { Authorization: `Bearer ${token}` };
    const list = http.get(`${api}/tasks`, { headers, timeout: "5s" });
    const tasks = readJson(list);
    if (!Array.isArray(tasks) || !tasks.length) {
      exec.test.abort(`Cần ít nhất một công việc mẫu cho ${name}.`);
    }
    return { headers, tasks: tasks.map(({ id, status }) => ({ id, status })) };
  });
}

export default function (accounts) {
  const iteration = exec.vu.iterationInScenario;
  const { headers, tasks } = accounts[(exec.vu.idInTest + iteration) % accounts.length];
  const filter = filters[(exec.vu.idInTest + iteration) % filters.length];
  const url = filter ? `${api}/tasks?status=${filter}` : `${api}/tasks`;
  const expected = tasks.filter((task) => !filter || task.status === filter);
  const response = http.get(url, { headers, timeout: "3s" });
  check(response, {
    "correct task list and status": (res) => {
      const rows = readJson(res);
      return (
        Array.isArray(rows) &&
        rows.length === expected.length &&
        rows.every((row, i) => row?.id === expected[i].id && row?.status === expected[i].status)
      );
    },
  });
  sleep(0.25);
}
