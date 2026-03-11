import React from 'react';
import {
  Layout,
  Menu,
  Avatar,
  Dropdown,
  Space,
  Typography,
  Button,
  Divider,
} from 'antd';
import {
  ProjectOutlined,
  LogoutOutlined,
  UserOutlined,
  SettingOutlined,
  SafetyOutlined,
} from '@ant-design/icons';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

// Import notification components
import NotificationBell from '../../../notifications/components/NotificationBell';
import { useNotificationWebSocket } from '../../../notifications/hooks/useNotificationWebSocket';

const { Header, Content, Footer } = Layout;
const { Text } = Typography;

/**
 * AppLayout Component - Layout chính của ứng dụng (header + content + footer)
 *
 * Bao gồm:
 * - Header: Logo, navigation menu, notification bell, user dropdown
 * - Content: <Outlet /> render các route con
 * - Footer: Copyright info
 *
 * ===== NOTIFICATION INTEGRATION =====
 * - NotificationBell: Hiển thị icon chuông + dropdown
 * - useNotificationWebSocket: Kết nối WebSocket để nhận realtime notifications
 *
 * Sử dụng trong React Router:
 * <Route element={<AppLayout />}>
 *   <Route path="/projects" element={...} />
 *   <Route path="/projects/:projectId" element={...} />
 * </Route>
 */
const AppLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  /**
   * Initialize WebSocket connection for realtime notifications
   *
   * Hook này sẽ:
   * - Tự động connect khi user đã login
   * - Subscribe /user/queue/notifications
   * - Tự động reconnect khi mất kết nối
   * - Add notification vào context khi nhận message
   */
  const { isConnected, connectionState } = useNotificationWebSocket();

  // Log WebSocket connection state (for debugging)
  React.useEffect(() => {
    console.log('[AppLayout] WebSocket connection state:', connectionState, isConnected);
  }, [connectionState, isConnected]);

  /**
   * Menu navigation chính (bên trái header)
   */
  const navItems = [
    {
      key: '/projects',
      icon: <ProjectOutlined />,
      label: 'Dự án',
    },
  ];

  /**
   * Xác định menu item nào đang active dựa trên pathname
   */
  const getSelectedKeys = () => {
    if (location.pathname.startsWith('/projects')) return ['/projects'];
    return [];
  };

  /**
   * Xử lý click navigation menu
   */
  const handleMenuClick = ({ key }) => {
    navigate(key);
  };

  /**
   * Dropdown menu cho user avatar (góc phải header)
   */
  const userMenuItems = [
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: 'Thông tin cá nhân',
      disabled: true, // Placeholder - chưa implement trang profile
    },
    {
      key: 'settings',
      icon: <SettingOutlined />,
      label: 'Cài đặt',
      disabled: true, // Placeholder
    },
    { type: 'divider' },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: 'Đăng xuất',
      danger: true,
    },
  ];

  /**
   * Xử lý click item trong dropdown user menu
   */
  const handleUserMenuClick = ({ key }) => {
    if (key === 'logout') {
      logout();
    }
    // Các key khác sẽ navigate tương ứng khi implement thêm
  };

  /**
   * Hiển thị tên người dùng
   */
  const displayName = user?.fullName || user?.full_name || user?.email || 'User';

  return (
    <Layout style={{ minHeight: '100vh' }}>
      {/* ============================================================ */}
      {/* HEADER                                                        */}
      {/* ============================================================ */}
      <Header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 24px',
          background: '#001529',
          position: 'sticky',
          top: 0,
          zIndex: 100,
          boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
        }}
      >
        {/* Logo + Navigation (bên trái) - Logo + Navigation (left side) */}
        <div style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
          {/* Logo */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              cursor: 'pointer',
              marginRight: 24,
            }}
            onClick={() => navigate('/projects')}
          >
            <SafetyOutlined
              style={{ fontSize: 24, color: '#1890ff', marginRight: 8 }}
            />
            <Text
              strong
              style={{ color: '#fff', fontSize: 16, whiteSpace: 'nowrap' }}
            >
              GeniDoc DMS
            </Text>
          </div>

          {/* Navigation Menu */}
          <Menu
            theme="dark"
            mode="horizontal"
            selectedKeys={getSelectedKeys()}
            items={navItems}
            onClick={handleMenuClick}
            style={{ flex: 1, border: 'none', minWidth: 0 }}
          />
        </div>

        {/* Right side: Notification Bell + User Dropdown */}
        <Space size="middle" align="center">
          {/* ============================================================ */}
          {/* NOTIFICATION BELL                                             */}
          {/* ============================================================ */}
          <NotificationBell />

          {/* Divider */}
          <Divider
            type="vertical"
            style={{ height: 24, borderColor: 'rgba(255,255,255,0.2)' }}
          />

          {/* ============================================================ */}
          {/* USER DROPDOWN                                                 */}
          {/* ============================================================ */}
          <Dropdown
            menu={{
              items: userMenuItems,
              onClick: handleUserMenuClick,
            }}
            trigger={['click']}
            placement="bottomRight"
          >
            <Space
              style={{ cursor: 'pointer', color: '#fff' }}
              size="small"
            >
              <Avatar
                size="small"
                icon={<UserOutlined />}
                style={{ backgroundColor: '#1890ff' }}
              />
              <Text style={{ color: '#fff', maxWidth: 150 }} ellipsis>
                {displayName}
              </Text>
            </Space>
          </Dropdown>
        </Space>
      </Header>

      {/* ============================================================ */}
      {/* CONTENT - Render các route con                                */}
      {/* ============================================================ */}
      <Content
        style={{
          padding: '24px',
          background: '#f0f2f5',
          minHeight: 'calc(100vh - 64px - 48px)', // header + footer
        }}
      >
        <div
          style={{
            maxWidth: 1400,
            margin: '0 auto',
            width: '100%',
          }}
        >
          <Outlet />
        </div>
      </Content>

      {/* ============================================================ */}
      {/* FOOTER                                                        */}
      {/* ============================================================ */}
      <Footer
        style={{
          textAlign: 'center',
          padding: '12px 50px',
          background: '#fafafa',
          borderTop: '1px solid #f0f0f0',
        }}
      >
        <Text type="secondary" style={{ fontSize: 12 }}>
          GeniDoc DMS © 2025 Genifast. Hệ thống Quản lý Tài liệu & Dự án.
        </Text>
      </Footer>
    </Layout>
  );
};

export default AppLayout;