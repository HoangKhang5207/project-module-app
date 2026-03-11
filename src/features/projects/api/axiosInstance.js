import axios from 'axios';
import { message } from 'antd';

/**
 * Axios Instance - Cấu hình HTTP client chung cho toàn bộ ứng dụng
 * Axios Instance - Common HTTP client configuration for the entire application
 *
 * Features:
 * - Base URL từ environment variable
 * - Tự động gắn JWT token vào header Authorization
 * - Interceptor xử lý lỗi response (401, 403, 500, ...)
 * - Auto redirect về login khi token hết hạn (401)
 */
const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8098',
  timeout: 30000, // 30 giây timeout
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Request Interceptor - Gắn JWT token vào mỗi request
 * Request Interceptor - Attach JWT token to every request
 *
 * Đọc access_token từ localStorage và gắn vào header Authorization.
 * Reads access_token from localStorage and attaches to Authorization header.
 *
 * Format: Authorization: Bearer <token>
 */
axiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

/**
 * Response Interceptor - Xử lý lỗi response tập trung
 * Response Interceptor - Centralized response error handling
 *
 * Xử lý các mã lỗi HTTP phổ biến:
 * Handles common HTTP error codes:
 * - 401 Unauthorized: Token hết hạn → clear auth & redirect login
 * - 403 Forbidden: Không có quyền → hiển thị message
 * - 404 Not Found: Tài nguyên không tồn tại
 * - 400 Bad Request: Dữ liệu không hợp lệ → hiển thị message từ server
 * - 500 Internal Server Error: Lỗi server
 */
axiosInstance.interceptors.response.use(
  (response) => {
    // Response thành công → trả về trực tiếp
    // Successful response → return directly
    return response;
  },
  (error) => {
    if (!error.response) {
      // Network error hoặc timeout
      // Network error or timeout
      message.error('Lỗi kết nối mạng. Vui lòng kiểm tra kết nối internet.');
      return Promise.reject(error);
    }

    const { status, data } = error.response;

    switch (status) {
      case 401:
        // Token hết hạn hoặc chưa xác thực → redirect login
        // Token expired or unauthenticated → redirect to login
        // Chỉ redirect nếu KHÔNG phải đang ở trang login (tránh loop)
        // Only redirect if NOT already on login page (avoid loop)
        if (!window.location.pathname.includes('/login')) {
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
          localStorage.removeItem('current_user');
          message.warning('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
          window.location.href = '/login';
        }
        break;

      case 403:
        message.error(
          data?.message || 'Bạn không có quyền thực hiện thao tác này.'
        );
        break;

      case 404:
        // Không hiển thị message cho 404 (để component tự xử lý)
        // Don't show message for 404 (let component handle it)
        break;

      case 400:
        // Hiển thị message lỗi từ server (nếu có)
        // Show error message from server (if available)
        if (data?.message) {
          message.error(data.message);
        }
        break;

      case 500:
        message.error('Lỗi hệ thống. Vui lòng thử lại sau.');
        break;

      default:
        if (data?.message) {
          message.error(data.message);
        }
        break;
    }

    return Promise.reject(error);
  }
);

export default axiosInstance;