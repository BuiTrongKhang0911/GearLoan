import { useState } from "react";
import { Plus, SquarePen } from "lucide-react";
import { useWrite } from "../../app/providers.jsx";
import {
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
import { useApi, useFilters } from "../../lib/query.js";

export function Categories() {
  const query = useApi("/categories");
  const [editing, setEditing] = useState(null);
  return (
    <>
      <PageTitle
        title="Categories"
        description="Organize equipment into groups."
        action={
          <Button tone="primary" icon={Plus} onClick={() => setEditing({})}>
            Add category
          </Button>
        }
      />
      <QueryState query={query}>
        {({ data }) =>
          data.length ? (
            <div className="panel table-panel">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.name}</strong>
                      </td>
                      <td>
                        <Button
                          icon={SquarePen}
                          aria-label={"Edit " + item.name}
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
            <Empty
              title="No categories yet"
              action={
                <Button onClick={() => setEditing({})}>Add category</Button>
              }
            />
          )
        }
      </QueryState>
      {editing && (
        <CategoryEditor item={editing} close={() => setEditing(null)} />
      )}
    </>
  );
}
function CategoryEditor({ item, close }) {
  const write = useWrite(item.id ? "/categories/" + item.id : "/categories", {
    method: item.id ? "PATCH" : "POST",
    message: "Category saved.",
  });
  return (
    <Dialog
      title={item.id ? "Edit category" : "Add category"}
      onClose={close}
      busy={write.isPending}
    >
      <form
        className="form dialog-form"
        onSubmit={(event) => {
          event.preventDefault();
          write.mutate(Object.fromEntries(new FormData(event.currentTarget)), {
            onSuccess: close,
          });
        }}
      >
        <Field label="Category name">
          <input
            name="name"
            required
            maxLength={80}
            defaultValue={item.name}
            disabled={write.isPending}
          />
        </Field>
        <ErrorNote error={write.error} />
        <SaveActions write={write} close={close} text="Save category" />
      </form>
    </Dialog>
  );
}
export function Members() {
  const { params, search, setSearch, set, clear, result } =
    useFilters("/users");
  const [editing, setEditing] = useState(null);
  return (
    <>
      <PageTitle
        title="Members"
        description="Issue accounts and manage access to equipment loans."
        action={
          <Button tone="primary" icon={Plus} onClick={() => setEditing({})}>
            Add member
          </Button>
        }
      />
      <FilterBar
        count={result.data?.meta.total}
        clear={clear}
        active={search || params.has("isActive")}
      >
        <SearchBox
          label="Search members"
          value={search}
          onChange={setSearch}
          placeholder="Full name or email"
        />
        <Select
          label="Account status"
          value={params.get("isActive") ?? ""}
          onChange={(value) => set("isActive", value)}
          options={[
            ["", "All statuses"],
            ["true", "Active"],
            ["false", "Disabled"],
          ]}
        />
      </FilterBar>
      <QueryState query={result}>
        {({ data, meta }) => (
          <>
            {data.length ? (
              <div className="panel table-panel">
                <table>
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th>Status</th>
                      <th>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.fullName}</strong>
                          <small>{item.email}</small>
                        </td>
                        <td>
                          <span
                            className={
                              "badge " +
                              (item.isActive
                                ? "badge-available"
                                : "badge-retired")
                            }
                          >
                            {item.isActive ? "Active" : "Disabled"}
                          </span>
                        </td>
                        <td>
                          <Button
                            icon={SquarePen}
                            aria-label={"Edit " + item.fullName}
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
              <Empty
                title={params.size ? "No matching members" : "No members yet"}
              />
            )}
            <Pagination
              meta={meta}
              onPage={(page) => set("page", String(page))}
            />
          </>
        )}
      </QueryState>
      {editing && (
        <MemberEditor item={editing} close={() => setEditing(null)} />
      )}
    </>
  );
}
function MemberEditor({ item, close }) {
  const write = useWrite(item.id ? "/users/" + item.id : "/users", {
    method: item.id ? "PATCH" : "POST",
    message: "Member saved.",
  });
  return (
    <Dialog
      title={item.id ? "Edit member" : "Add member"}
      onClose={close}
      busy={write.isPending}
    >
      <form
        className="form dialog-form"
        onSubmit={(event) => {
          event.preventDefault();
          const fields = Object.fromEntries(new FormData(event.currentTarget));
          if (item.id) {
            fields.isActive = fields.isActive === "true";
            if (!fields.password) delete fields.password;
          }
          write.mutate(fields, { onSuccess: close });
        }}
      >
        <fieldset disabled={write.isPending}>
          <Field label="Full name">
            <input
              name="fullName"
              defaultValue={item.fullName}
              required
              maxLength={100}
            />
          </Field>
          <Field label="Email address">
            <input
              name="email"
              type="email"
              autoComplete="off"
              defaultValue={item.email}
              required
              maxLength={254}
            />
          </Field>
          <Field
            label={item.id ? "New password (optional)" : "Initial password"}
            help={
              item.id
                ? "A password change signs this member out of existing sessions."
                : "Use at least 10 characters."
            }
          >
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              required={!item.id}
              minLength={10}
              maxLength={72}
            />
          </Field>
          {item.id && (
            <Field label="Account status">
              <select name="isActive" defaultValue={String(item.isActive)}>
                <option value="true">Active</option>
                <option value="false">Disabled</option>
              </select>
            </Field>
          )}
        </fieldset>
        <ErrorNote error={write.error} />
        <SaveActions write={write} close={close} text="Save member" />
      </form>
    </Dialog>
  );
}
function SaveActions({ write, close, text }) {
  return (
    <footer className="form-actions">
      <Button onClick={close} disabled={write.isPending}>
        Cancel
      </Button>
      <Button type="submit" tone="primary" disabled={write.isPending}>
        {write.isPending ? "Saving…" : text}
      </Button>
    </footer>
  );
}
