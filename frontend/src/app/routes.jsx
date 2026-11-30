import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { Button, Empty, ErrorNote } from "../components/ui.jsx";
import { Login } from "../features/auth/Login.jsx";
import { lazy, Suspense } from "react";
import {
  Equipment,
  EquipmentDetail,
} from "../features/equipment/Equipment.jsx";
import { LoanDetail, LoanRequest, Loans } from "../features/loans/Loans.jsx";
import { Categories, Members } from "../features/administration/Admin.jsx";
import { Layout } from "./layout.jsx";
import { Providers, useAuth } from "./providers.jsx";
const Dashboard = lazy(() =>
  import("../features/dashboard/Dashboard.jsx").then((module) => ({
    default: module.Dashboard,
  })),
);
function Protected() {
  const { user } = useAuth();
  const location = useLocation();
  return user ? (
    <Layout />
  ) : (
    <Navigate
      to="/login"
      state={{ from: location.pathname + location.search }}
      replace
    />
  );
}
function Gate({ role }) {
  return useAuth().user.role === role ? (
    <Outlet />
  ) : (
    <Empty
      title="Access denied"
      description="Your role does not have access to this page."
      action={<Button to="/">Back to overview</Button>}
    />
  );
}
function AppRoutes() {
  const { user, loading, error, retry } = useAuth();
  if (loading)
    return (
      <main className="login-page">
        <div className="skeleton" role="status" aria-label="Loading">
          <i />
          <i />
          <i />
        </div>
      </main>
    );
  if (error)
    return (
      <main className="login-page">
        <div className="panel feedback">
          <ErrorNote error={error} />
          <Button onClick={retry}>Retry</Button>
        </div>
      </main>
    );
  return (
    <Routes>
      <Route
        path="/login"
        element={user ? <Navigate to="/" replace /> : <Login />}
      />
      <Route element={<Protected />}>
        <Route
          index
          element={
            <Suspense
              fallback={
                <div className="skeleton" role="status" aria-label="Loading">
                  <i />
                  <i />
                  <i />
                </div>
              }
            >
              <Dashboard />
            </Suspense>
          }
        />
        <Route path="/equipment" element={<Equipment />} />
        <Route path="/equipment/:id" element={<EquipmentDetail />} />
        <Route path="/loans" element={<Loans />} />
        <Route path="/loans/:id" element={<LoanDetail />} />
        <Route element={<Gate role="MEMBER" />}>
          <Route path="/loans/new" element={<LoanRequest />} />
        </Route>
        <Route element={<Gate role="ADMIN" />}>
          <Route path="/admin/categories" element={<Categories />} />
          <Route path="/admin/users" element={<Members />} />
        </Route>
        <Route
          path="*"
          element={
            <Empty
              title="Page not found"
              action={<Button to="/">Back to overview</Button>}
            />
          }
        />
      </Route>
    </Routes>
  );
}
export function App() {
  return (
    <BrowserRouter>
      <Providers>
        <AppRoutes />
      </Providers>
    </BrowserRouter>
  );
}
