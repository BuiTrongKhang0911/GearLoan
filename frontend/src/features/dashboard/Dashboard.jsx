import {
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CalendarDays,
  ClipboardList,
  Clock3,
  PackageCheck,
  Plus,
  Timer,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Bar } from "react-chartjs-2";
import {
  BarElement,
  CategoryScale,
  Chart,
  LinearScale,
  Tooltip,
} from "chart.js";
import { useAuth } from "../../app/providers.jsx";
import {
  Badge,
  Button,
  Empty,
  PageTitle,
  QueryState,
} from "../../components/ui.jsx";
import { date } from "../../lib/display.js";
import { useApi } from "../../lib/query.js";
import { LoanTable } from "../loans/Loans.jsx";
Chart.register(BarElement, CategoryScale, LinearScale, Tooltip);
function Metric({ label, value, icon: Icon, style, to }) {
  return (
    <Link to={to} className="panel metric">
      <span className={"metric-icon " + style}>
        <Icon size={20} />
      </span>
      <ArrowUpRight size={16} className="metric-arrow" />
      <span>{label}</span>
      <strong>{value}</strong>
    </Link>
  );
}
export function Dashboard() {
  const { user } = useAuth();
  const admin = user.role === "ADMIN";
  const summary = useApi("/dashboard", { refetchInterval: 60_000 });
  const name = user.fullName.trim().split(/\s+/)[0];
  return (
    <>
      <PageTitle
        title={admin ? "Equipment overview" : "Welcome, " + name}
        description={
          admin
            ? "Monitor inventory, active loans, and upcoming returns."
            : "Track your equipment requests and upcoming returns."
        }
        action={
          <Button
            tone="primary"
            icon={admin ? Boxes : Plus}
            to={admin ? "/equipment" : "/loans/new"}
          >
            {admin ? "Manage equipment" : "New request"}
          </Button>
        }
      />
      <QueryState query={summary}>
        {({ data }) => (
          <>
            <div className="metric-grid">
              <Metric
                label={admin ? "Available" : "Pending"}
                value={
                  admin
                    ? data.equipmentCounts.AVAILABLE
                    : data.loanCounts.PENDING
                }
                icon={admin ? PackageCheck : ClipboardList}
                style="mint"
                to={
                  admin
                    ? "/equipment?availability=AVAILABLE"
                    : "/loans?status=PENDING"
                }
              />
              <Metric
                label="Reserved"
                value={
                  admin
                    ? data.equipmentCounts.RESERVED
                    : data.loanCounts.APPROVED
                }
                icon={Clock3}
                style="sand"
                to={
                  admin
                    ? "/equipment?availability=RESERVED"
                    : "/loans?status=APPROVED"
                }
              />
              <Metric
                label="Borrowed"
                value={
                  admin
                    ? data.equipmentCounts.BORROWED
                    : data.loanCounts.BORROWED
                }
                icon={Boxes}
                style="sky"
                to={
                  admin
                    ? "/equipment?availability=BORROWED"
                    : "/loans?status=BORROWED"
                }
              />
              <Metric
                label="Overdue"
                value={data.overdueCount}
                icon={Timer}
                style="blush"
                to="/loans?overdue=true"
              />
            </div>
            {admin ? (
              <div className="dashboard-grid">
                <section className="panel section">
                  <div className="section-title">
                    <div>
                      <h2>Loans by category</h2>
                      <p>Equipment currently checked out</p>
                    </div>
                  </div>
                  {data.activeByCategory.some((item) => item.count > 0) ? (
                    <div className="chart">
                      <Bar
                        role="img"
                        aria-label={data.activeByCategory
                          .map((item) => item.name + ": " + item.count)
                          .join(", ")}
                        data={{
                          labels: data.activeByCategory.map(
                            (item) => item.name,
                          ),
                          datasets: [
                            {
                              label: "Borrowed",
                              data: data.activeByCategory.map(
                                (item) => item.count,
                              ),
                              backgroundColor: "#2e8b78",
                              borderRadius: 6,
                              maxBarThickness: 18,
                            },
                          ],
                        }}
                        options={{
                          indexAxis: "y",
                          responsive: true,
                          maintainAspectRatio: false,
                          animation: false,
                          scales: {
                            x: {
                              beginAtZero: true,
                              ticks: { precision: 0 },
                              grid: { color: "#e8eef0" },
                            },
                            y: {
                              grid: { display: false },
                              ticks: { color: "#39515b" },
                            },
                          },
                        }}
                      />
                    </div>
                  ) : (
                    <Empty title="No equipment checked out" />
                  )}
                </section>
                <section className="panel section">
                  <div className="section-title">
                    <div>
                      <h2>Inventory condition</h2>
                      <p>Equipment outside the lending pool</p>
                    </div>
                  </div>
                  {["MAINTENANCE", "RETIRED"].map((status) => (
                    <Link
                      className="breakdown"
                      key={status}
                      to={"/equipment?availability=" + status}
                    >
                      <Badge value={status} />
                      <strong>{data.equipmentCounts[status]}</strong>
                      <ArrowRight size={15} />
                    </Link>
                  ))}
                </section>
              </div>
            ) : (
              <section className="panel section due-section">
                <div className="section-title">
                  <div>
                    <h2>Due in the next 48 hours</h2>
                    <p>Return times are shown in Vietnam time</p>
                  </div>
                </div>
                {data.dueSoon.length ? (
                  data.dueSoon.map((item) => (
                    <Link
                      className="breakdown"
                      key={item.id}
                      to={"/loans/" + item.id}
                    >
                      <span className="due-icon">
                        <CalendarDays size={18} />
                      </span>
                      <strong>{item.equipment.name}</strong>
                      <span>{date(item.dueAt)}</span>
                      <ArrowRight size={15} />
                    </Link>
                  ))
                ) : (
                  <Empty title="No upcoming returns" />
                )}
              </section>
            )}
            <section>
              <div className="section-title recent-title">
                <div>
                  <h2>Recent loans</h2>
                  <p>Latest requests and their current status</p>
                </div>
                <Button icon={ArrowRight} to="/loans">
                  View all
                </Button>
              </div>
              {data.recentLoans.length ? (
                <LoanTable items={data.recentLoans} admin={admin} />
              ) : (
                <Empty title="No recent loans" />
              )}
            </section>
          </>
        )}
      </QueryState>
    </>
  );
}
