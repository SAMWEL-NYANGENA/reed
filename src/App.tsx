import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import { DashboardLayout } from "@/layouts/DashboardLayout";

import { Landing } from "@/pages/Landing";
import { Login } from "@/pages/Login";
import { Register } from "@/pages/Register";
import { Terms } from "@/pages/Terms";
import { Redirecting } from "@/pages/Redirecting";
import { ForgotPassword } from "@/pages/ForgotPassword";
import { ResetPassword } from "@/pages/ResetPassword";

import { WorkerHome } from "@/pages/worker/WorkerHome";
import { WorkerProfile } from "@/pages/worker/WorkerProfile";
import { WorkerDocuments } from "@/pages/worker/WorkerDocuments";
import { WorkerMessages } from "@/pages/worker/WorkerMessages";
import { WorkerMarketplace } from "@/pages/worker/WorkerMarketplace";

import { EmployerBrowse } from "@/pages/employer/EmployerBrowse";
import { EmployerSaved } from "@/pages/employer/EmployerSaved";
import { EmployerMessages } from "@/pages/employer/EmployerMessages";
import { EmployerAccount } from "@/pages/employer/EmployerAccount";

import { AdminOverview } from "@/pages/admin/AdminOverview";
import { AdminHires } from "@/pages/admin/AdminHires";
import { AdminVerifications } from "@/pages/admin/AdminVerifications";
import { AdminWorkers } from "@/pages/admin/AdminWorkers";
import { AdminEmployers } from "@/pages/admin/AdminEmployers";
import { AdminPayouts } from "@/pages/admin/AdminPayouts";
import { AdminSettings } from "@/pages/admin/AdminSettings";

function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center text-center px-6">
      <p className="text-6xl font-display font-semibold text-slate-900">404</p>
      <p className="text-slate-500 mt-2">This page doesn't exist.</p>
      <a href="/" className="mt-6 text-emerald-600 font-medium hover:text-emerald-700">
        Back to home
      </a>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/redirecting" element={<Redirecting />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          {/* Worker routes */}
          <Route path="/worker" element={<DashboardLayout allowedRoles={["worker"]} />}>
            <Route index element={<WorkerHome />} />
            <Route path="profile" element={<WorkerProfile />} />
            <Route path="documents" element={<WorkerDocuments />} />
            <Route path="marketplace" element={<WorkerMarketplace />} />
            <Route path="messages" element={<WorkerMessages />} />
          </Route>

          {/* Employer routes */}
          <Route path="/employer" element={<DashboardLayout allowedRoles={["employer"]} />}>
            <Route index element={<EmployerBrowse />} />
            <Route path="saved" element={<EmployerSaved />} />
            <Route path="messages" element={<EmployerMessages />} />
            <Route path="account" element={<EmployerAccount />} />
          </Route>

          {/* Admin routes */}
          <Route path="/admin" element={<DashboardLayout allowedRoles={["admin"]} />}>
            <Route index element={<AdminOverview />} />
            <Route path="hires" element={<AdminHires />} />
            <Route path="verifications" element={<AdminVerifications />} />
            <Route path="workers" element={<AdminWorkers />} />
            <Route path="employers" element={<AdminEmployers />} />
            <Route path="payouts" element={<AdminPayouts />} />
            <Route path="settings" element={<AdminSettings />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
