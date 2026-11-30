import { useState } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Box,
  Camera,
  Headphones,
  Laptop,
  Lightbulb,
  Plus,
  SquarePen,
  Tag,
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
import { availabilities, label } from "../../lib/display.js";
import { useApi, useFilters } from "../../lib/query.js";
export const categoryOptions = (items) =>
  items.map((item) => [String(item.id), item.name]);
function GearIcon({ category }) {
  const type = category.toLowerCase();
  const [Icon, color] = type.includes("camera")
    ? [Camera, "mint"]
    : type.includes("audio")
      ? [Headphones, "lavender"]
      : type.includes("lighting")
        ? [Lightbulb, "sand"]
        : type.includes("comput")
          ? [Laptop, "sky"]
          : [Box, "stone"];
  return (
    <span className={"gear-icon " + color}>
      <Icon size={29} strokeWidth={1.65} />
    </span>
  );
}
export function Equipment() {
  const { user } = useAuth();
  const admin = user.role === "ADMIN";
  const { params, search, setSearch, set, clear, result } =
    useFilters("/equipment");
  const categories = useApi("/categories");
  const [editing, setEditing] = useState(null);
  return (
    <>
      <PageTitle
        title="Equipment"
        description={
          admin
            ? "Manage inventory and equipment availability."
            : "Find equipment for your next club activity."
        }
        action={
          admin && (
            <Button tone="primary" icon={Plus} onClick={() => setEditing({})}>
              Add equipment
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
          label="Search equipment"
          value={search}
          onChange={setSearch}
          placeholder="Name or asset code"
        />
        <Select
          label="Category"
          value={params.get("categoryId") ?? ""}
          onChange={(value) => set("categoryId", value)}
          options={[
            ["", "All categories"],
            ...categoryOptions(categories.data?.data ?? []),
          ]}
        />
        <Select
          label="Availability"
          value={params.get("availability") ?? ""}
          onChange={(value) => set("availability", value)}
          options={[
            ["", "All availability"],
            ...availabilities
              .filter((value) => admin || value !== "RETIRED")
              .map((value) => [value, label(value)]),
          ]}
        />
        <Select
          label="Sort by"
          value={params.get("sort") ?? ""}
          onChange={(value) => set("sort", value)}
          options={[
            ["", "Name (A–Z)"],
            ["-name", "Name (Z–A)"],
            ["assetCode", "Asset code (A–Z)"],
            ["-assetCode", "Asset code (Z–A)"],
          ]}
        />
      </FilterBar>
      {categories.isError && (
        <div className="feedback">
          <ErrorNote error={categories.error} />
          <Button onClick={() => categories.refetch()}>Retry categories</Button>
        </div>
      )}
      <QueryState query={result}>
        {({ data, meta }) => (
          <>
            {data.length === 0 ? (
              <Empty
                title={
                  params.size > 0 ? "No matching equipment" : "No equipment yet"
                }
                action={
                  admin &&
                  params.size === 0 && (
                    <Button icon={Plus} onClick={() => setEditing({})}>
                      Add equipment
                    </Button>
                  )
                }
              />
            ) : admin ? (
              <div className="panel table-panel">
                <table>
                  <thead>
                    <tr>
                      <th>Equipment</th>
                      <th>Category</th>
                      <th>Operational status</th>
                      <th>Availability</th>
                      <th>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <Link
                            className="table-link"
                            to={"/equipment/" + item.id}
                          >
                            {item.name}
                          </Link>
                          <small className="code">{item.assetCode}</small>
                        </td>
                        <td>{item.category.name}</td>
                        <td>
                          <Badge value={item.operationalStatus} />
                        </td>
                        <td>
                          <Badge value={item.availability} />
                        </td>
                        <td>
                          <Button
                            aria-label={"Edit " + item.name}
                            icon={SquarePen}
                            onClick={() => setEditing(item)}
                          >
                            Edit
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="equipment-grid">
                {data.map((item) => (
                  <article className="panel gear-card" key={item.id}>
                    <div className="gear-card-top">
                      <GearIcon category={item.category.name} />
                      <Badge value={item.availability} />
                    </div>
                    <div>
                      <p className="gear-category">{item.category.name}</p>
                      <h2>{item.name}</h2>
                      <span className="code">{item.assetCode}</span>
                    </div>
                    <div className="gear-actions">
                      <Button to={"/equipment/" + item.id}>View details</Button>
                      {item.availability === "AVAILABLE" && (
                        <Button
                          tone="primary"
                          to={"/loans/new?equipmentId=" + item.id}
                        >
                          Request
                        </Button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
            <Pagination
              meta={meta}
              onPage={(page) => set("page", String(page))}
            />
          </>
        )}
      </QueryState>
      {editing && (
        <EquipmentEditor
          item={editing}
          close={() => setEditing(null)}
          categories={categories}
        />
      )}
    </>
  );
}
export function EquipmentDetail() {
  const { id } = useParams();
  const item = useApi("/equipment/" + id);
  const categories = useApi("/categories");
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  return (
    <>
      <Link className="back-link" to="/equipment">
        <ArrowLeft size={16} /> Equipment
      </Link>
      <QueryState query={item}>
        {({ data }) => (
          <>
            <PageTitle
              title={data.name}
              description={data.assetCode}
              action={
                user.role === "ADMIN" ? (
                  <Button icon={SquarePen} onClick={() => setEditing(true)}>
                    Edit equipment
                  </Button>
                ) : (
                  data.availability === "AVAILABLE" && (
                    <Button
                      tone="primary"
                      icon={ArrowRight}
                      to={"/loans/new?equipmentId=" + id}
                    >
                      Request equipment
                    </Button>
                  )
                )
              }
            />
            <section className="panel gear-detail">
              <GearIcon category={data.category.name} />
              <dl>
                <div>
                  <dt>
                    <Tag size={15} /> Category
                  </dt>
                  <dd>{data.category.name}</dd>
                </div>
                <div>
                  <dt>Availability</dt>
                  <dd>
                    <Badge value={data.availability} />
                  </dd>
                </div>
                <div>
                  <dt>Operational status</dt>
                  <dd>
                    <Badge value={data.operationalStatus} />
                  </dd>
                </div>
              </dl>
            </section>
            {editing && (
              <EquipmentEditor
                item={data}
                close={() => setEditing(false)}
                categories={categories}
              />
            )}
          </>
        )}
      </QueryState>
    </>
  );
}
function EquipmentEditor({ item, close, categories }) {
  const existing = Boolean(item.id);
  const [operation, setOperation] = useState(item.operationalStatus ?? "READY");
  const write = useWrite(existing ? "/equipment/" + item.id : "/equipment", {
    method: existing ? "PATCH" : "POST",
    message: "Equipment saved.",
  });
  const retire =
    existing && item.operationalStatus !== "RETIRED" && operation === "RETIRED";
  return (
    <Dialog
      title={existing ? "Edit equipment" : "Add equipment"}
      onClose={close}
      busy={write.isPending}
    >
      <form
        className="form dialog-form"
        onSubmit={(event) => {
          event.preventDefault();
          const values = Object.fromEntries(new FormData(event.currentTarget));
          values.categoryId = Number(values.categoryId);
          if (existing) values.operationalStatus = operation;
          write.mutate(values, { onSuccess: close });
        }}
      >
        <fieldset disabled={write.isPending}>
          <Field label="Name">
            <input
              name="name"
              defaultValue={item.name}
              maxLength={120}
              required
            />
          </Field>
          <Field
            label="Asset code"
            help={
              existing
                ? "Asset codes are permanent."
                : "Use letters, numbers, and hyphens."
            }
          >
            <input
              name={existing ? undefined : "assetCode"}
              readOnly={existing}
              defaultValue={item.assetCode}
              maxLength={40}
              pattern="[A-Za-z0-9\-]+"
              required
            />
          </Field>
          <Field label="Category">
            <select
              name="categoryId"
              required
              defaultValue={item.category?.id ?? ""}
            >
              <option value="">Select a category</option>
              {categoryOptions(categories.data?.data ?? []).map(
                ([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ),
              )}
            </select>
          </Field>
          {existing && (
            <Select
              label="Operational status"
              value={operation}
              onChange={setOperation}
              disabled={item.operationalStatus === "RETIRED"}
              options={["READY", "MAINTENANCE", "RETIRED"].map((value) => [
                value,
                label(value),
              ])}
            />
          )}
          {retire && (
            <label className="check">
              <input type="checkbox" required /> Confirm permanent retirement
            </label>
          )}
        </fieldset>
        <ErrorNote error={write.error ?? categories.error} />
        <footer className="form-actions">
          <Button onClick={close} disabled={write.isPending}>
            Cancel
          </Button>
          <Button
            tone="primary"
            type="submit"
            disabled={write.isPending || categories.isPending}
          >
            Save equipment
          </Button>
        </footer>
      </form>
    </Dialog>
  );
}
