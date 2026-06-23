// App.tsx
import { createBrowserRouter, RouterProvider, Navigate, Outlet } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import Header from "./components/Header";
import ProtectedRoute from "./components/ProtectedRoute";
import LoginForm from "./pages/Auth/LoginForm";
import { LeadTable } from "./pages/leadQualifierCv/leadQualifierCv";
import { LeadCvBruteTable } from "./pages/leadBruteCv/leadBruteCv";

function AppLayout() {
  return (
    <>
      <Header />
      <Outlet />
    </>
  );
}

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: "/login", element: <LoginForm /> },
      {
        path: "/leadqualifiercv",
        element: (
          <ProtectedRoute>
            <LeadTable />
          </ProtectedRoute>
        )
      },
      {
        path: "/leadbrutecv",
        element: (
          <ProtectedRoute>
            <LeadCvBruteTable />
          </ProtectedRoute>
        )
      },
      { path: "/", element: <Navigate to="/login" replace /> }
    ]
  }
]);

// 🔑 Change: Export App default instead of rendering here
export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}