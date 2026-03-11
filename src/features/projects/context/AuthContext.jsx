import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { message } from 'antd';
import axiosInstance from '../api/axiosInstance';

/**
 * AuthContext - Context quản lý xác thực người dùng
 * Authentication management context
 *
 * Maps to Backend:
 * - POST /api/v1/auth/login → AuthController.login()
 * - POST /api/v1/auth/logout → AuthController.logout()
 * - GET  /api/v1/users/me → UserController.getProfile()
 *
 * Lưu trữ:
 * - access_token: Lưu trong localStorage (JWT)
 * - refresh_token: Lưu trong localStorage (nếu có)
 * - user: Thông tin người dùng hiện tại
 *
 * provides:
 * - user: Object thông tin user hiện tại
 * - isAuthenticated: Boolean đang đăng nhập hay không
 * - loading: Boolean đang kiểm tra auth
 * - login(email, password): Function đăng nhập
 * - logout(): Function đăng xuất
 * - refreshUser(): Function reload thông tin user
 */
const AuthContext = createContext(null);

/**
 * Token keys trong localStorage
 * Token keys in localStorage
 */
const TOKEN_KEY = 'access_token';
const REFRESH_TOKEN_KEY = 'refresh_token';
const USER_KEY = 'current_user';

/**
 * AuthProvider Component - Provider bọc toàn bộ app
 * AuthProvider Component - Wraps the entire app
 *
 * @param {Object} props
 * @param {React.ReactNode} props.children
 */
export const AuthProvider = ({ children }) => {
  /** Thông tin người dùng hiện tại - Current user info */
  const [user, setUser] = useState(null);

  /** Trạng thái đang kiểm tra auth (khi mount) - Auth checking state */
  const [loading, setLoading] = useState(true);

  // ============================================================
  // AUTH STATE INITIALIZATION
  // ============================================================

  /**
   * Kiểm tra auth state khi component mount
   * Check auth state on component mount
   *
   * Nếu có token trong localStorage → gọi API /users/profile để lấy user info
   * If token exists in localStorage → call /users/profile API to get user info
   * Nếu token hết hạn → clear storage và redirect về login
   * If token expired → clear storage and redirect to login
   */
  useEffect(() => {
    const initializeAuth = async () => {
      const token = localStorage.getItem(TOKEN_KEY);
      const cachedUser = localStorage.getItem(USER_KEY);

      if (!token) {
        // Không có token → chưa đăng nhập
        // No token → not logged in
        setLoading(false);
        return;
      }

      try {
        // Thử load user từ cache trước (tránh flash loading)
        // Try to load user from cache first (avoid loading flash)
        if (cachedUser) {
          setUser(JSON.parse(cachedUser));
        }

        // Verify token bằng cách gọi API /users/profile
        // Verify token by calling /users/profile API
        const response = await axiosInstance.get('/api/v1/users/profile');
        const currentUser = response.data;
        setUser(currentUser);
        localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
      } catch (error) {
        console.error('Auth initialization failed:', error);
        // Token hết hạn hoặc không hợp lệ → clear auth
        // Token expired or invalid → clear auth
        clearAuthData();
      } finally {
        setLoading(false);
      }
    };

    initializeAuth();
  }, []);

  // ============================================================
  // AUTH METHODS
  // ============================================================

  /**
   * Đăng nhập - Login
   *
   * API: POST /api/v1/auth/login
   * Backend: AuthController.login() → AuthService.login()
   *
   * Request body: { email: String, password: String }
   * Response: { access_token: String, refresh_token: String, user: Object }
   *
   * Lưu ý: Backend trả JWT trong response body (không phải cookie).
   * Note: Backend returns JWT in response body (not cookies).
   *
   * @param {string} email - Email đăng nhập
   * @param {string} password - Mật khẩu
   * @returns {Promise<Object>} Thông tin user sau khi đăng nhập
   */
  const login = useCallback(async (email, password) => {
    try {
      const response = await axiosInstance.post('/api/v1/auth/login', {
        email,
        password,
      });

      const data = response.data;

      // Lưu tokens vào localStorage
      // Save tokens to localStorage
      if (data.access_token) {
        localStorage.setItem(TOKEN_KEY, data.access_token);
      }
      if (data.refresh_token) {
        localStorage.setItem(REFRESH_TOKEN_KEY, data.refresh_token);
      }

      // Lấy thông tin user sau khi có token
      // Fetch user info after getting token
      let currentUser = data.user || data;
      
      // Nếu response không chứa user info, gọi /users/profile
      // If response doesn't contain user info, call /users/profile
      if (!currentUser.email && !currentUser.id) {
        const meResponse = await axiosInstance.get('/api/v1/users/profile');
        currentUser = meResponse.data;
      }

      setUser(currentUser);
      localStorage.setItem(USER_KEY, JSON.stringify(currentUser));

      message.success('Đăng nhập thành công!');
      return currentUser;
    } catch (error) {
      console.error('Login error:', error);
      const errorMsg =
        error.response?.data?.message ||
        error.response?.data?.error ||
        'Đăng nhập thất bại. Vui lòng kiểm tra lại email và mật khẩu.';
      message.error(errorMsg);
      throw error;
    }
  }, []);

  /**
   * Đăng xuất - Logout
   *
   * API: POST /api/v1/auth/logout (optional, nếu Backend hỗ trợ)
   * Backend: AuthController.logout()
   *
   * Xử lý:
   * 1. Gọi API logout (để invalidate token ở server nếu có)
   * 2. Clear toàn bộ auth data trong localStorage
   * 3. Reset user state
   * 4. Redirect về trang login
   *
   * Flow:
   * 1. Call logout API (to invalidate server-side token if applicable)
   * 2. Clear all auth data from localStorage
   * 3. Reset user state
   * 4. Redirect to login page
   */
  const logout = useCallback(async () => {
    try {
      // Gọi API logout (best-effort, không block nếu lỗi)
      // Call logout API (best-effort, don't block on error)
      await axiosInstance.post('/api/v1/auth/logout').catch(() => {
        // Bỏ qua lỗi logout ở server (token có thể đã hết hạn)
        // Ignore server logout errors (token might already be expired)
      });
    } finally {
      // Luôn clear local auth data dù API lỗi
      // Always clear local auth data regardless of API errors
      clearAuthData();
      setUser(null);
      message.info('Đã đăng xuất.');

      // Redirect về login page
      // Redirect to login page
      window.location.href = '/login';
    }
  }, []);

  /**
   * Reload thông tin user hiện tại - Refresh current user info
   *
   * API: GET /api/v1/auth/me
   * Dùng khi cần cập nhật lại thông tin user (ví dụ sau khi đổi profile).
   * Used when user info needs refreshing (e.g., after profile update).
   */
  const refreshUser = useCallback(async () => {
    try {
      const response = await axiosInstance.get('/api/v1/auth/me');
      const currentUser = response.data;
      setUser(currentUser);
      localStorage.setItem(USER_KEY, JSON.stringify(currentUser));
      return currentUser;
    } catch (error) {
      console.error('Refresh user error:', error);
      clearAuthData();
      setUser(null);
      throw error;
    }
  }, []);

  /**
   * Xóa toàn bộ auth data khỏi localStorage
   * Clear all auth data from localStorage
   */
  const clearAuthData = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  };

  // ============================================================
  // COMPUTED VALUES
  // ============================================================

  /**
   * Kiểm tra đã đăng nhập hay chưa
   * Check if user is authenticated
   */
  const isAuthenticated = useMemo(() => {
    return !!user && !!localStorage.getItem(TOKEN_KEY);
  }, [user]);

  // ============================================================
  // CONTEXT VALUE
  // ============================================================

  const contextValue = useMemo(
    () => ({
      /** Thông tin user hiện tại - Current user info */
      user,
      /** Đã đăng nhập hay chưa - Is authenticated */
      isAuthenticated,
      /** Đang kiểm tra auth (loading ban đầu) - Auth checking state */
      loading,
      /** Hàm đăng nhập - Login function */
      login,
      /** Hàm đăng xuất - Logout function */
      logout,
      /** Hàm reload user info - Refresh user function */
      refreshUser,
    }),
    [user, isAuthenticated, loading, login, logout, refreshUser]
  );

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
};

/**
 * Custom hook để sử dụng AuthContext
 * Custom hook to use AuthContext
 *
 * @returns {Object} { user, isAuthenticated, loading, login, logout, refreshUser }
 * @throws {Error} Nếu dùng ngoài AuthProvider - If used outside AuthProvider
 */
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;