import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Spin } from 'antd';
import { useAuth } from '../../context/AuthContext';

/**
 * ProtectedRoute Component - Route bảo vệ yêu cầu đăng nhập
 * Protected route component that requires authentication
 *
 * Sử dụng:
 * <Route path="/projects" element={<ProtectedRoute><ProjectListPage /></ProtectedRoute>} />
 *
 * Logic:
 * - Nếu đang loading (kiểm tra auth) → hiển thị spinner
 * - Nếu chưa đăng nhập → redirect về /login (kèm location để redirect lại sau login)
 * - Nếu đã đăng nhập → render children
 *
 * Flow:
 * - If loading (checking auth) → show spinner
 * - If not authenticated → redirect to /login (with location for post-login redirect)
 * - If authenticated → render children
 *
 * @param {Object} props
 * @param {React.ReactNode} props.children - Component con cần bảo vệ
 */
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  // Đang kiểm tra auth → hiển thị loading spinner toàn trang
  // Checking auth → show full-page loading spinner
  if (loading) {
    return (
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          minHeight: '100vh',
        }}
      >
        <Spin size="large" tip="Đang kiểm tra xác thực..." />
      </div>
    );
  }

  // Chưa đăng nhập → redirect về login
  // Not authenticated → redirect to login
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Đã đăng nhập → render component con
  // Authenticated → render children
  return children;
};

export default ProtectedRoute;