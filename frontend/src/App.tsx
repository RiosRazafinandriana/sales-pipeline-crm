// App.tsx
import {
  createBrowserRouter,
  RouterProvider,
  Navigate,
  Outlet,
} from "react-router-dom";

import ProtectedRoute from "./components/ProtectedRoute";
import LoginForm from "./pages/Auth/LoginForm";

import Sidebar from "./components/SideBar/SideBar";

import "./index.css";
import DashboardPage from "./pages/Dashboard/DashboardPage";
import UnauthorizedPage from "./pages/Auth/UnauthorizedPage";
import AdminPage from "./pages/Administrator/AdminPage";
import { AuthProvider } from "./context/AuthProvider";

function AppLayout() {
  return (
    <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>
      <Sidebar />
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flex: 1,
          minWidth: 0,
          overflow: "hidden",
        }}
      >
        <main
          style={{
            flex: 1,
            overflowY: "auto",
            overflowX: "hidden",
            background: "#0F111A",
          }}
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}

const router = createBrowserRouter([
  { path: "/login", element: <LoginForm /> },
  { path: "/unauthorized", element: <UnauthorizedPage /> },
  { path: "/", element: <Navigate to="/login" replace /> },

  // {
  //   // Accessible à tous les utilisateurs connectés
  //   element: (
  //     <ProtectedRoute>
  //       <AppLayout />
  //     </ProtectedRoute>
  //   ),
  //   children: [{ path: "/dashboard", element: <DashboardPage /> }],
  // },
  {
    // Admin seulement
    element: (
      <ProtectedRoute allowedRoles={["admin"]}>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [{ path: "/admin", element: <AdminPage /> }],
  },
  {
    // Client seulement
    element: (
      <ProtectedRoute allowedRoles={["client"]}>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [{ path: "/dashboard", element: <DashboardPage /> }],
  },
]);

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}
