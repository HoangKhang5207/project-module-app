import React, { useState, useEffect } from 'react';
import {
  Form,
  Input,
  Button,
  Card,
  Typography,
  Space,
  Divider,
  Alert,
} from 'antd';
import {
  UserOutlined,
  LockOutlined,
  LoginOutlined,
  SafetyOutlined,
} from '@ant-design/icons';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const { Title, Text, Paragraph } = Typography;

/**
 * LoginPage Component - Trang đăng nhập
 * Login page component
 *
 * Maps to Backend:
 * - POST /api/v1/auth/login
 * - Body: { email: String, password: String }
 * - Response: { access_token, refresh_token, user }
 *
 * Features:
 * - Form đăng nhập với validation
 * - Auto-redirect nếu đã đăng nhập
 * - Redirect về trang trước đó sau khi đăng nhập (via location.state.from)
 * - Loading state khi đang xử lý
 */
const LoginPage = () => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  /**
   * Đường dẫn redirect sau khi login thành công
   * Redirect path after successful login
   *
   * Nếu user bị redirect từ trang khác → quay về trang đó
   * Mặc định → trang danh sách dự án
   *
   * If user was redirected from another page → go back to that page
   * Default → project list page
   */
  const redirectTo = location.state?.from?.pathname || '/projects';

  /**
   * Auto-redirect nếu đã đăng nhập
   * Auto-redirect if already authenticated
   */
  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectTo, { replace: true });
    }
  }, [isAuthenticated, navigate, redirectTo]);

  /**
   * Xử lý submit form đăng nhập
   * Handle login form submission
   *
   * @param {Object} values - { email: string, password: string }
   */
  const handleSubmit = async (values) => {
    setLoading(true);
    setError(null);

    try {
      await login(values.email, values.password);
      // Redirect sau khi đăng nhập thành công
      // Redirect after successful login
      navigate(redirectTo, { replace: true });
    } catch (err) {
      // Error message đã được hiển thị trong login() function
      // Error message is already displayed in login() function
      setError(
        err.response?.data?.message ||
        'Đăng nhập thất bại. Vui lòng thử lại.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
        padding: 16,
      }}
    >
      <Card
        style={{
          width: 420,
          maxWidth: '100%',
          borderRadius: 12,
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.15)',
        }}
        bodyStyle={{ padding: '32px 28px' }}
      >
        {/* Header - Logo & Title */}
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <SafetyOutlined
            style={{ fontSize: 48, color: '#1890ff', marginBottom: 12 }}
          />
          <Title level={3} style={{ margin: 0 }}>
            GeniDoc DMS
          </Title>
          <Text type="secondary">
            Hệ thống Quản lý Tài liệu & Dự án
          </Text>
        </div>

        <Divider style={{ margin: '12px 0 24px' }} />

        {/* Error alert (nếu có) - Error alert (if any) */}
        {error && (
          <Alert
            type="error"
            showIcon
            message={error}
            closable
            onClose={() => setError(null)}
            style={{ marginBottom: 16 }}
          />
        )}

        {/* Login Form */}
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          requiredMark={false}
          autoComplete="on"
        >
          {/* Email input */}
          <Form.Item
            name="email"
            label="Email"
            rules={[
              { required: true, message: 'Vui lòng nhập email!' },
              { type: 'email', message: 'Email không hợp lệ!' },
            ]}
          >
            <Input
              prefix={<UserOutlined />}
              placeholder="Nhập email đăng nhập..."
              size="large"
              autoComplete="email"
              disabled={loading}
            />
          </Form.Item>

          {/* Password input */}
          <Form.Item
            name="password"
            label="Mật khẩu"
            rules={[
              { required: true, message: 'Vui lòng nhập mật khẩu!' },
              { min: 6, message: 'Mật khẩu tối thiểu 6 ký tự!' },
            ]}
          >
            <Input.Password
              prefix={<LockOutlined />}
              placeholder="Nhập mật khẩu..."
              size="large"
              autoComplete="current-password"
              disabled={loading}
            />
          </Form.Item>

          {/* Submit button */}
          <Form.Item style={{ marginBottom: 12 }}>
            <Button
              type="primary"
              htmlType="submit"
              size="large"
              block
              loading={loading}
              icon={<LoginOutlined />}
            >
              {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </Button>
          </Form.Item>
        </Form>

        {/* Footer info */}
        <div style={{ textAlign: 'center', marginTop: 8 }}>
          <Paragraph type="secondary" style={{ fontSize: 12, margin: 0 }}>
            Hệ thống quản lý tài liệu GeniDoc DMS v1.0
          </Paragraph>
          <Paragraph type="secondary" style={{ fontSize: 12, margin: 0 }}>
            © 2025 Genifast. All rights reserved.
          </Paragraph>
        </div>
      </Card>
    </div>
  );
};

export default LoginPage;