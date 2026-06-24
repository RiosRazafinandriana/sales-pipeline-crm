// App.tsx
import { createBrowserRouter, RouterProvider, Navigate, Outlet } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import Header from "./components/Header/Header";
import ProtectedRoute from "./components/ProtectedRoute";
import LoginForm from "./pages/Auth/LoginForm";
import { LeadTable } from "./pages/leadQualifierCv/leadQualifierCv";
import { LeadCvBruteTable } from "./pages/leadBruteCv/leadBruteCv";
import Sidebar from "./components/SideBar/SideBar";
import { Dashboard } from "./pages/Dashboard/Dashboard";

function AuthLayout() {
  return <Outlet />;
}

function AppLayout() {
  return (
    <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      <Sidebar />
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0, overflow: 'hidden' }}>
        <Header />
        <main style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', background: '#0F111A' }}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

const router = createBrowserRouter([
  {
    element: <AuthLayout />,
    children: [
      { path: "/login", element: <LoginForm /> },
      { path: "/", element: <Navigate to="/login" replace /> },
    ],
  },
  {
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      { path: "/leadqualifiercv", element: <LeadTable /> },
      { path: "/leadbrutecv", element: <LeadCvBruteTable /> },
      { path: "/dashboard", element: <Dashboard /> },
    ],
  },
]);

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}