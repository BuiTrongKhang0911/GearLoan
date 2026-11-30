import { useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ClipboardList,
  Package,
  Plus,
} from "lucide-react";
import { useAuth, useWrite } from "../../app/providers.jsx";
import {
  Badge,
  Button,
  Dialog,
  Empty,
  ErrorNote,
  Field,
  FilterBar,
  PageTitle,
  Pagination,
  QueryState,
  SearchBox,
  Select,
} from "../../components/ui.jsx";
import { withQuery } from "../../lib/api.js";
import {
  date,
  expiredReservation,
  label,
  localValue,
  statuses,
  utcValue,
} from "../../lib/display.js";
import { useApi, useFilters } from "../../lib/query.js";

export function LoanTable({ items, admin }) {
  return (
    <>
      <div className="panel table-panel loans-table">
        <table>
          <thead>
            <tr>
              <th>Loan</th>
              <th>Equipment</th>
              {admin && <th>Borrower</th>}
              <th>Status</th>
              <th>Due at</th>
              <th>Requested</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>
                  <Link className="table-link code" to={"/loans/" + item.id}>
                    {item.code}
                  </Link>
                </td>
                <td>
                  {item.equipment.name}
                  <small className="code">{item.equipment.assetCode}</small>
                </td>
                {admin && <td>{item.borrower.fullName}</td>}
                <td>
                  <LoanBadges item={item} />
                </td>
                <td className={item.isOverdue ? "danger" : undefined}>
                  {date(item.dueAt)}
                </td>
                <td>{date(item.createdAt)}</td>
                <td>
                  <Link
                    className="arrow-link"
                    aria-label={"View " + item.code}
                    to={"/loans/" + item.id}
                  >
                    <ArrowRight size={17} />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mobile-loans">
        {items.map((item) => (
          <article className="panel mobile-loan" key={item.id}>
            <div>
              <Link className="table-link code" to={"/loans/" + item.id}>
                {item.code}
              </Link>
              <LoanBadges item={item} />
            </div>
            <Link className="table-link" to={"/loans/" + item.id}>
              {item.equipment.name}
            </Link>
            {admin && <p>{item.borrower.fullName}</p>}
            <p>Due {date(item.dueAt)}</p>
          </article>
        ))}
      </div>
    </>
  );
}
export function LoanBadges({ item }) {
  return (
    <span className="badges">
      <Badge value={item.status} />
      {item.isOverdue && <Badge value="OVERDUE" />}
      {expiredReservation(item) && (
        <Badge value="OVERDUE" text="Reservation expired" />
      )}
    </span>
  );
}
export function Loans() {
  const { user } = useAuth();
  const admin = user.role === "ADMIN";
  const { params, search, setSearch, set, clear, result } = useFilters(
    "/loans",
    { refetchInterval: 60_000 },
  );
  return (
    <>
      <PageTitle
        title={admin ? "Loan management" : "My loans"}
        description="Track requests, reservations, and returns."
        action={
          !admin && (
            <Button tone="primary" icon={Plus} to="/loans/new">
              New request
            </Button>
          )
        }
      />
      <FilterBar
        count={result.data?.meta.total}
        clear={clear}
        active={search || [...params].some(([key]) => key !== "page")}
      >
        <SearchBox
          label="Search loans"
          value={search}
          onChange={setSearch}
          placeholder={
            admin ? "Code, equipment, or borrower" : "Loan code or equipment"
          }
        />
        <Select
          label="Status"
          value={params.get("status") ?? ""}
          onChange={(value) => set("status", value)}
          options={[
            ["", "All statuses"],
            ...statuses.map((value) => [value, label(value)]),
          ]}
        />
        <Select
          label="Due status"
          value={params.get("overdue") ?? ""}
          onChange={(value) => set("overdue", value)}
          options={[
            ["", "Any due status"],
            ["true", "Overdue"],
            ["false", "Not overdue"],
          ]}
        />
        <Select
          label="Sort by"
          value={params.get("sort") ?? ""}
          onChange={(value) => set("sort", value)}
          options={[
            ["", "Newest requests"],
            ["createdAt", "Oldest requests"],
            ["dueAt", "Earliest due date"],
            ["-dueAt", "Latest due date"],
          ]}
        />
      </FilterBar>
      <QueryState query={result}>
        {({ data, meta }) => (
          <>
            {data.length ? (
              <LoanTable items={data} admin={admin} />
            ) : (
              <Empty
                title={params.size ? "No matching loans" : "No loans yet"}
                action={
                  !admin &&
                  !params.size && (
                    <Button to="/equipment">Browse equipment</Button>
                  )
                }
              />
            )}
            <Pagination
              meta={meta}
              onPage={(page) => set("page", String(page))}
            />
          </>
        )}
      </QueryState>
    </>
  );
}
export function LoanRequest() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [selection, choose] = useState(params.get("equipmentId") ?? "");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const [purpose, setPurpose] = useState("");
  const [due, setDue] = useState(() =>
    localValue(new Date(Date.now() + 86_400_000)),
  );
  const [review, setReview] = useState(false);
  const equipment = useApi(
    withQuery("/equipment", {
      q: filter,
      page,
      limit: 12,
      availability: "AVAILABLE",
    }),
  );
  const selected = useApi("/equipment/" + selection, {
    enabled: Boolean(selection),
  });
  const write = useWrite("/loans", { message: "Loan request submitted." });
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilter(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);
  const now = Date.now();
  const dueInstant = due ? new Date(due + "+07:00").getTime() : 0;
  const validDate = dueInstant > now && dueInstant <= now + 14 * 86_400_000;
  const valid =
    validDate &&
    purpose.trim() &&
    selected.data?.data.availability === "AVAILABLE";
  const selectedName = selected.data?.data.name;
  return (
    <>
      <Link className="back-link" to="/loans">
        <ArrowLeft size={16} /> My loans
      </Link>
      <PageTitle
        title="New request"
        description="Choose an item and tell the club when you’ll return it."
      />
      <form
        className="panel request-form form"
        onSubmit={(event) => {
          event.preventDefault();
          if (valid) setReview(true);
        }}
      >
        <div className="form-section">
          <h2>Equipment</h2>
          {selectedName && (
            <div className="selection">
              <Package size={18} />
              <strong>{selectedName}</strong>
              <span className="code">{selected.data.data.assetCode}</span>
              <Badge value={selected.data.data.availability} />
              <Button onClick={() => choose("")}>Change</Button>
            </div>
          )}
          {selection && selected.isError && (
            <ErrorNote error={selected.error} />
          )}
          {(!selectedName ||
            selected.data.data.availability !== "AVAILABLE") && (
            <>
              <SearchBox
                label="Find available equipment"
                value={search}
                onChange={setSearch}
                placeholder="Search by name or asset code"
              />
              <QueryState query={equipment}>
                {({ data, meta }) => (
                  <>
                    {data.length ? (
                      <div className="pick-list">
                        {data.map((item) => (
                          <button
                            type="button"
                            key={item.id}
                            onClick={() => choose(String(item.id))}
                          >
                            <Package size={17} />
                            <span>
                              {item.name}
                              <small>{item.category.name}</small>
                            </span>
                            <span className="code">{item.assetCode}</span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <Empty title="No available equipment matches" />
                    )}
                    <Pagination meta={meta} onPage={setPage} />
                  </>
                )}
              </QueryState>
            </>
          )}
        </div>
        <div className="form-section">
          <h2>Loan details</h2>
          <Field label="Purpose" help={purpose.length + " / 300"}>
            <textarea
              rows={3}
              maxLength={300}
              required
              value={purpose}
              onChange={(event) => setPurpose(event.target.value)}
            />
          </Field>
          <Field
            label="Return date and time"
            help="Vietnam time (UTC+7). Select a time within the next 14 days."
          >
            <input
              type="datetime-local"
              required
              value={due}
              min={localValue(new Date(now + 60_000))}
              max={localValue(new Date(now + 14 * 86_400_000))}
              onChange={(event) => setDue(event.target.value)}
            />
          </Field>
        </div>
        <div className="info-note">
          <ClipboardList size={18} /> A request holds the equipment once an
          administrator approves it.
        </div>
        <footer className="form-actions">
          <Button to="/loans">Cancel</Button>
          <Button
            tone="primary"
            type="submit"
            disabled={!valid}
            icon={ArrowRight}
          >
            Review request
          </Button>
        </footer>
      </form>
      {review && (
        <Dialog
          title="Review request"
          busy={write.isPending}
          onClose={() => setReview(false)}
        >
          <div className="dialog-form form">
            <dl className="details">
              <div>
                <dt>Equipment</dt>
                <dd>{selectedName}</dd>
              </div>
              <div>
                <dt>Return by (Vietnam time)</dt>
                <dd>{date(utcValue(due))}</dd>
              </div>
              <div>
                <dt>Purpose</dt>
                <dd>{purpose}</dd>
              </div>
            </dl>
            <ErrorNote error={write.error} />
            <footer className="form-actions">
              <Button
                disabled={write.isPending}
                onClick={() => setReview(false)}
              >
                Back
              </Button>
              <Button
                tone="primary"
                icon={Check}
                disabled={write.isPending || !valid}
                onClick={() => {
                  write.mutate(
                    {
                      equipmentId: Number(selection),
                      purpose: purpose.trim(),
                      dueAt: utcValue(due),
                    },
                    { onSuccess: ({ data }) => navigate("/loans/" + data.id) },
                  );
                }}
              >
                {write.isPending ? "Submitting…" : "Submit request"}
              </Button>
            </footer>
          </div>
        </Dialog>
      )}
    </>
  );
}

const actionLabels = {
  APPROVE: "Approve",
  REJECT: "Reject",
  CANCEL: "Cancel request",
  CHECK_OUT: "Check out",
  RETURN: "Record return",
};
const timelineLabels = {
  REQUESTED: "Request submitted",
  APPROVE: "Approved",
  REJECT: "Rejected",
  CANCEL: "Cancelled",
  CHECK_OUT: "Checked out",
  RETURN_GOOD: "Returned in good condition",
  RETURN_DAMAGED: "Returned damaged",
};
export function LoanDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const admin = user.role === "ADMIN";
  const loan = useApi("/loans/" + id, { refetchInterval: 60_000 });
  const events = useApi("/loans/" + id + "/events");
  const item = useApi("/equipment/" + loan.data?.data.equipment.id, {
    enabled: Boolean(loan.data?.data),
  });
  const [action, setAction] = useState(null);
  return (
    <>
      <Link className="back-link" to="/loans">
        <ArrowLeft size={16} /> {admin ? "Loans" : "My loans"}
      </Link>
      <QueryState query={loan}>
        {({ data }) => {
          const expired = expiredReservation(data);
          const cancel = ["PENDING", "APPROVED"].includes(data.status);
          const actions = [
            ...(admin && data.status === "PENDING"
              ? [
                  ...(+new Date(data.dueAt) > Date.now() ? ["APPROVE"] : []),
                  "REJECT",
                ]
              : []),
            ...(admin && data.status === "APPROVED" && !expired
              ? ["CHECK_OUT"]
              : []),
            ...(admin && data.status === "BORROWED" ? ["RETURN"] : []),
            ...(cancel ? ["CANCEL"] : []),
          ];
          return (
            <>
              <PageTitle
                title={data.code}
                description={data.equipment.name}
                action={<LoanBadges item={data} />}
              />
              <div className="detail-layout">
                <section className="panel detail-section">
                  <h2>Loan details</h2>
                  <dl className="details">
                    <div>
                      <dt>Equipment</dt>
                      <dd>
                        {item.data ? (
                          <Link
                            className="table-link"
                            to={"/equipment/" + data.equipment.id}
                          >
                            {data.equipment.name}
                          </Link>
                        ) : (
                          data.equipment.name
                        )}
                        <small className="code">
                          {data.equipment.assetCode}
                        </small>
                      </dd>
                    </div>
                    <div>
                      <dt>Borrower</dt>
                      <dd>{data.borrower.fullName}</dd>
                    </div>
                    <div>
                      <dt>
                        <CalendarDays size={15} /> Due at (Vietnam time)
                      </dt>
                      <dd className={data.isOverdue ? "danger" : undefined}>
                        {date(data.dueAt)}
                      </dd>
                    </div>
                    {data.checkedOutAt && (
                      <div>
                        <dt>Checked out</dt>
                        <dd>{date(data.checkedOutAt)}</dd>
                      </div>
                    )}
                    {data.returnedAt && (
                      <div>
                        <dt>Returned</dt>
                        <dd>{date(data.returnedAt)}</dd>
                      </div>
                    )}
                    {data.returnCondition && (
                      <div>
                        <dt>Return condition</dt>
                        <dd>{label(data.returnCondition)}</dd>
                      </div>
                    )}
                    <div className="full-detail">
                      <dt>Purpose</dt>
                      <dd className="user-text">{data.purpose}</dd>
                    </div>
                  </dl>
                  {expired && (
                    <div className="info-note">
                      The reservation has expired. Cancel it to release the
                      equipment.
                    </div>
                  )}
                  {actions.length > 0 && (
                    <div className="detail-actions">
                      {actions.map((value, index) => (
                        <Button
                          key={value}
                          tone={
                            ["REJECT", "CANCEL"].includes(value)
                              ? "secondary"
                              : index === 0
                                ? "primary"
                                : "secondary"
                          }
                          onClick={() => setAction(value)}
                        >
                          {actionLabels[value]}
                        </Button>
                      ))}
                    </div>
                  )}
                </section>
                <section className="panel detail-section">
                  <h2>Activity timeline</h2>
                  <QueryState query={events}>
                    {({ data }) => (
                      <ol className="timeline">
                        {data.map((event) => (
                          <li key={event.id}>
                            <span className="timeline-marker">
                              <Check size={14} />
                            </span>
                            <div>
                              <strong>{timelineLabels[event.action]}</strong>
                              <p>
                                {event.actor.fullName} · {date(event.createdAt)}
                              </p>
                              {event.note && (
                                <p className="timeline-note user-text">
                                  {event.note}
                                </p>
                              )}
                            </div>
                          </li>
                        ))}
                      </ol>
                    )}
                  </QueryState>
                </section>
              </div>
              {action && (
                <LoanAction
                  id={id}
                  action={action}
                  close={() => setAction(null)}
                />
              )}
            </>
          );
        }}
      </QueryState>
    </>
  );
}
function LoanAction({ id, action, close }) {
  const [condition, setCondition] = useState("GOOD");
  const write = useWrite("/loans/" + id + "/actions", {
    message: "Loan updated.",
  });
  const isReturn = action === "RETURN";
  const needsNote =
    action === "REJECT" || (isReturn && condition === "DAMAGED");
  const descriptions = {
    APPROVE: "Approval reserves this equipment for the member.",
    CHECK_OUT: "Confirm the equipment has been handed to the member.",
    CANCEL: "Cancel this request and release any reservation.",
    RETURN: "Select the equipment’s condition after inspection.",
  };
  return (
    <Dialog title={actionLabels[action]} busy={write.isPending} onClose={close}>
      <form
        className="dialog-form form"
        onSubmit={(event) => {
          event.preventDefault();
          const note = String(
            new FormData(event.currentTarget).get("note") ?? "",
          ).trim();
          write.mutate(
            {
              action: isReturn ? "RETURN_" + condition : action,
              ...(note ? { note } : {}),
            },
            { onSuccess: close },
          );
        }}
      >
        {descriptions[action] && (
          <p className="muted">{descriptions[action]}</p>
        )}
        {isReturn && (
          <Select
            label="Condition"
            value={condition}
            onChange={setCondition}
            disabled={write.isPending}
            options={[
              ["GOOD", "Good"],
              ["DAMAGED", "Damaged"],
            ]}
          />
        )}
        {(isReturn || needsNote) && (
          <Field label={needsNote ? "Note (required)" : "Note (optional)"}>
            <textarea
              name="note"
              rows={3}
              maxLength={500}
              required={needsNote}
              disabled={write.isPending}
            />
          </Field>
        )}
        <ErrorNote error={write.error} />
        <footer className="form-actions">
          <Button disabled={write.isPending} onClick={close}>
            Back
          </Button>
          <Button tone="primary" type="submit" disabled={write.isPending}>
            {actionLabels[action]}
          </Button>
        </footer>
      </form>
    </Dialog>
  );
}
