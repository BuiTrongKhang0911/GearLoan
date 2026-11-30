import { cloneElement, useEffect, useId, useRef } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Check,
  Clock,
  Inbox,
  OctagonMinus,
  Package,
  Search,
  X,
} from "lucide-react";
import { label } from "../lib/display.js";
export function Button({
  tone = "secondary",
  icon: Icon,
  to,
  children,
  className = "",
  ...props
}) {
  const css = "button button-" + tone + (className ? " " + className : "");
  const content = (
    <>
      {Icon && <Icon size={17} aria-hidden="true" />}
      {children}
    </>
  );
  return to ? (
    <Link className={css} to={to} {...props}>
      {content}
    </Link>
  ) : (
    <button type="button" className={css} {...props}>
      {content}
    </button>
  );
}
export function PageTitle({ title, description, action }) {
  return (
    <div className="page-title">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}
const statusIcons = {
  AVAILABLE: Check,
  RETURNED: Check,
  READY: Check,
  PENDING: Clock,
  RESERVED: Clock,
  OVERDUE: AlertCircle,
  REJECTED: AlertCircle,
  MAINTENANCE: AlertCircle,
  RETIRED: OctagonMinus,
  CANCELLED: OctagonMinus,
  APPROVED: Check,
  BORROWED: Package,
};
export function Badge({ value, text }) {
  const Icon = statusIcons[value] ?? Package;
  return (
    <span className={"badge badge-" + value.toLowerCase()}>
      <Icon size={13} aria-hidden="true" />
      {text ?? label(value)}
    </span>
  );
}
export function Field({ label, children, help }) {
  const id = useId();
  const native = ["input", "select", "textarea"].includes(children.type);
  const control = native
    ? cloneElement(children, {
        "aria-labelledby": id,
        "aria-describedby": help ? id + "-help" : undefined,
      })
    : children;
  return (
    <label className="field">
      <span id={id}>{label}</span>
      {control}
      {help && <small id={id + "-help"}>{help}</small>}
    </label>
  );
}
export function Select({ label, value, options, onChange, ...props }) {
  return (
    <Field label={label}>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        {...props}
      >
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </Field>
  );
}
export function SearchBox({ label = "Search", value, onChange, placeholder }) {
  return (
    <Field label={label}>
      <span className="search">
        <Search size={18} />
        <input
          type="search"
          value={value}
          maxLength={100}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
        />
      </span>
    </Field>
  );
}
export function ErrorNote({ error }) {
  if (!error) return null;
  return (
    <div className="error-note" role="alert">
      <AlertCircle size={18} />
      <div>
        {error.message || "Unable to complete the request."}
        {error.details?.length > 0 && (
          <ul>
            {error.details.map(({ field, message }) => (
              <li key={field + message}>
                {field} · {message}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
export function QueryState({ query, children }) {
  if (query.isPending)
    return (
      <div className="skeleton" role="status" aria-label="Loading">
        <i />
        <i />
        <i />
      </div>
    );
  if (query.isError)
    return (
      <div className="panel feedback">
        <ErrorNote error={query.error} />
        <Button onClick={() => query.refetch()}>Retry</Button>
      </div>
    );
  return children(query.data);
}
export function Empty({ title, description, action }) {
  return (
    <div className="empty">
      <span>
        <Inbox size={22} />
      </span>
      <h2>{title}</h2>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}
export function Pagination({ meta, onPage }) {
  if (meta.totalPages <= 1 && meta.page === 1) return null;
  return (
    <nav className="pagination" aria-label="Pagination">
      <span>
        Page {meta.page} of {Math.max(1, meta.totalPages)}
      </span>
      <div>
        <Button disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)}>
          Previous
        </Button>
        <Button
          disabled={meta.page >= meta.totalPages}
          onClick={() => onPage(meta.page + 1)}
        >
          Next
        </Button>
      </div>
    </nav>
  );
}
export function Dialog({ title, onClose, busy, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    const focused = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (focused?.isConnected) focused.focus();
    };
  }, []);
  return (
    <dialog
      className="dialog"
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <header>
        <h2>{title}</h2>
        <button
          className="icon-button"
          type="button"
          disabled={busy}
          onClick={onClose}
          aria-label="Close dialog"
        >
          <X size={20} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function FilterBar({ children, count, clear, active }) {
  return (
    <section className="panel filter-panel" aria-label="Filters">
      <div className="filter-fields">{children}</div>
      <div className="filter-footer">
        <span role="status">
          {count === undefined
            ? ""
            : count + (count === 1 ? " result" : " results")}
        </span>
        {active && (
          <button type="button" onClick={clear}>
            Clear filters
          </button>
        )}
      </div>
    </section>
  );
}
