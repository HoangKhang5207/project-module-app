import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import viVN from 'antd/locale/vi_VN';
import dayjs from 'dayjs';
import 'dayjs/locale/vi';
import './index.css';
import AppRoutes from './routes';
import { AuthProvider } from './features/projects/context/AuthContext';
import { NotificationProvider } from './features/notifications/context/NotificationContext';

// Cấu hình dayjs locale tiếng Việt
dayjs.locale('vi');

/**
 * Entry point chính của ứng dụng
 *
 * Cấu trúc Provider (theo thứ tự từ ngoài vào trong):
 *
 * BrowserRouter → AuthProvider → NotificationProvider → ConfigProvider → AppRoutes
 *
 * Giải thích thứ tự:
 * Order explanation:
 * 1. BrowserRouter: Cần thiết cho routing toàn app
 * 2. AuthProvider: Quản lý authentication, cần trước Notification
 * 3. NotificationProvider: Quản lý notification state, cần auth info
 * 4. ConfigProvider: Ant Design config (locale, theme)
 * 5. AppRoutes: Render routes
 */
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <NotificationProvider>
          <ConfigProvider
            locale={viVN}
            theme={{
              token: {
                colorPrimary: '#1890ff',
                borderRadius: 6,
              },
            }}
          >
            <AppRoutes />
          </ConfigProvider>
        </NotificationProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);