import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

// Auth components
import LoginPage from './features/projects/pages/LoginPage';
import ProtectedRoute from './features/projects/components/Auth/ProtectedRoute';
import AppLayout from './features/projects/components/Layout/AppLayout';

// Project pages
import ProjectListPage from './features/projects/components/ProjectList/ProjectListPage';
import ProjectDetailPage from './features/projects/components/ProjectDetail/ProjectDetailPage';

/**
 * AppRoutes Component - Định nghĩa toàn bộ routing của ứng dụng
 * Application routes definition
 *
 * Cấu trúc routes:
 * Structure:
 *
 * /login           → LoginPage (public, không cần auth)
 * /                → Redirect → /projects
 *
 * / (AppLayout)    ← ProtectedRoute (yêu cầu đăng nhập)
 *   /projects      → ProjectListPage
 *   /projects/:id  → ProjectDetailPage
 *
 * *                → Redirect → /projects (fallback)
 */
const AppRoutes = () => {
  return (
    <Routes>
      {/* ============================================================ */}
      {/* PUBLIC ROUTES - Không yêu cầu đăng nhập                     */}
      {/* PUBLIC ROUTES - No authentication required                    */}
      {/* ============================================================ */}

      {/* Trang đăng nhập - Login page */}
      <Route path="/login" element={<LoginPage />} />

      {/* ============================================================ */}
      {/* PROTECTED ROUTES - Yêu cầu đăng nhập                        */}
      {/* PROTECTED ROUTES - Authentication required                    */}
      {/* ============================================================ */}

      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        {/* Trang danh sách dự án - Project list page */}
        <Route path="/projects" element={<ProjectListPage />} />

        {/* Trang chi tiết dự án - Project detail page */}
        <Route path="/projects/:projectId" element={<ProjectDetailPage />} />
      </Route>

      {/* ============================================================ */}
      {/* REDIRECTS & FALLBACK                                          */}
      {/* ============================================================ */}

      {/* Root redirect → /projects */}
      <Route path="/" element={<Navigate to="/projects" replace />} />

      {/* Fallback: trang không tồn tại → redirect về /projects */}
      {/* Fallback: non-existent pages → redirect to /projects */}
      <Route path="*" element={<Navigate to="/projects" replace />} />
    </Routes>
  );
};

export default AppRoutes;