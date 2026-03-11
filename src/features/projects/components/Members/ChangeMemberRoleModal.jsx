import React, { useState, useEffect } from 'react';
import {
  Modal,
  Select,
  message,
  Spin,
  Descriptions,
  Tag,
  Space,
  Typography,
  Alert,
} from 'antd';
import { SwapOutlined, TeamOutlined, CrownOutlined } from '@ant-design/icons';
import { projectMemberApi, projectRoleApi } from '../../api';
import { SYSTEM_ROLES } from '../../constants';

const { Option } = Select;
const { Text } = Typography;

/**
 * ChangeMemberRoleModal Component - Modal đổi vai trò thành viên
 * Modal for changing a member's role in the project
 *
 * Maps to: PUT /api/v1/projects/{projectId}/members/{userId}/role/{newRoleId}
 * Backend: ProjectController.changeMemberRole() → ProjectService.changeMemberRole()
 *
 * Business Rules (từ ProjectService.changeMemberRole):
 * - Vai trò mới phải thuộc cùng dự án
 * - KHÔNG cho phép hạ vai trò Leader (Trưởng dự án) xuống vai trò khác qua API này
 *   → Dùng API Transfer Leadership thay thế
 * - Dự án phải ACTIVE
 * RBAC: Cần quyền projects:member:update-role
 *
 * @param {Object} props
 * @param {boolean} props.visible - Trạng thái hiển thị modal
 * @param {number} props.projectId - ID dự án
 * @param {Object} props.member - ProjectMemberResponse của thành viên đang đổi vai trò
 * @param {Function} props.onCancel - Callback khi đóng modal
 * @param {Function} props.onSuccess - Callback khi đổi vai trò thành công
 */
const ChangeMemberRoleModal = ({ visible, projectId, member, onCancel, onSuccess }) => {
  const [loading, setLoading] = useState(false);

  /** Vai trò mới được chọn - Selected new role ID */
  const [selectedRoleId, setSelectedRoleId] = useState(null);

  /** Danh sách vai trò trong dự án - Project roles list */
  const [roles, setRoles] = useState([]);
  const [loadingRoles, setLoadingRoles] = useState(false);

  // ============================================================
  // DATA LOADING
  // ============================================================

  /**
   * Load danh sách vai trò khi mở modal
   * Load project roles when modal opens
   */
  useEffect(() => {
    if (visible && projectId) {
      loadProjectRoles();
      // Reset selected role khi mở modal mới
      // Reset selected role when modal opens
      setSelectedRoleId(null);
    }
  }, [visible, projectId]);

  /**
   * Lấy danh sách vai trò trong dự án
   * Fetch project roles for the role selector
   *
   * API: GET /api/v1/projects/{projectId}/roles
   * Lọc bỏ vai trò hiện tại của member và vai trò Trưởng dự án
   * Filter out member's current role and Leader role
   */
  const loadProjectRoles = async () => {
    setLoadingRoles(true);
    try {
      const response = await projectRoleApi.getRoles(projectId);
      const allRoles = response.data || [];

      // Lọc bỏ vai trò Trưởng dự án (Leader)
      // Backend chặn việc gán Leader qua API này, nên FE ẩn luôn
      // Filter out Leader role: Backend blocks Leader assignment via this API, so FE hides it
      const assignableRoles = allRoles.filter(
        (r) => r.name !== SYSTEM_ROLES.LEADER
      );

      setRoles(assignableRoles);
    } catch (error) {
      console.error('Load project roles error:', error);
      message.error('Không thể tải danh sách vai trò.');
    } finally {
      setLoadingRoles(false);
    }
  };

  // ============================================================
  // EVENT HANDLERS
  // ============================================================

  /**
   * Xử lý submit đổi vai trò
   * Handle role change submission
   *
   * API: PUT /api/v1/projects/{projectId}/members/{userId}/role/{newRoleId}
   * Không có body, chỉ dùng path params
   */
  const handleSubmit = async () => {
    if (!selectedRoleId) {
      message.warning('Vui lòng chọn vai trò mới!');
      return;
    }

    if (selectedRoleId === member?.project_role_id) {
      message.warning('Vai trò mới phải khác vai trò hiện tại!');
      return;
    }

    setLoading(true);
    try {
      await projectMemberApi.changeMemberRole(
        projectId,
        member.user_id,
        selectedRoleId
      );
      message.success(
        `Đã đổi vai trò của "${member.user_full_name}" thành công!`
      );
      onSuccess?.();
    } catch (error) {
      console.error('Change member role error:', error);
      const errorMsg =
        error.response?.data?.message || 'Không thể đổi vai trò thành viên.';
      message.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Xử lý đóng modal
   * Handle modal close
   */
  const handleCancel = () => {
    setSelectedRoleId(null);
    onCancel();
  };

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <Modal
      title={
        <Space>
          <SwapOutlined />
          <span>Đổi vai trò thành viên</span>
        </Space>
      }
      open={visible}
      onOk={handleSubmit}
      onCancel={handleCancel}
      confirmLoading={loading}
      okText="Xác nhận đổi vai trò"
      cancelText="Hủy"
      width={520}
      destroyOnClose
      maskClosable={false}
      okButtonProps={{ disabled: !selectedRoleId || selectedRoleId === member?.project_role_id }}
    >
      {/* Thông tin thành viên hiện tại - Current member info */}
      <Descriptions
        bordered
        column={1}
        size="small"
        style={{ marginBottom: 16 }}
        title="Thông tin thành viên"
      >
        <Descriptions.Item label="Họ tên">
          {member?.user_full_name || 'N/A'}
        </Descriptions.Item>
        <Descriptions.Item label="Email">
          {member?.user_email || 'N/A'}
        </Descriptions.Item>
        <Descriptions.Item label="Vai trò hiện tại">
          <Tag
            color={
              member?.project_role_name === SYSTEM_ROLES.LEADER
                ? 'red'
                : member?.project_role_name === SYSTEM_ROLES.MEMBER
                ? 'blue'
                : 'purple'
            }
          >
            {member?.project_role_name || 'Chưa gán'}
          </Tag>
        </Descriptions.Item>
      </Descriptions>

      {/* Thông báo cảnh báo cho vai trò Leader */}
      {/* Warning alert for Leader role */}
      {member?.project_role_name === SYSTEM_ROLES.LEADER && (
        <Alert
          type="warning"
          showIcon
          icon={<CrownOutlined />}
          message="Không thể đổi vai trò Trưởng dự án qua đây"
          description={
            <span>
              Để thay đổi Trưởng dự án, hãy sử dụng chức năng{' '}
              <Text strong>"Chuyển quyền Trưởng dự án"</Text> trong trang danh
              sách thành viên.
            </span>
          }
          style={{ marginBottom: 16 }}
        />
      )}

      {/* Select chọn vai trò mới - New role selector */}
      {member?.project_role_name !== SYSTEM_ROLES.LEADER && (
        <Spin spinning={loadingRoles}>
          <div style={{ marginBottom: 8 }}>
            <Text strong>Chọn vai trò mới / Select new role:</Text>
          </div>
          <Select
            placeholder="Chọn vai trò mới..."
            value={selectedRoleId}
            onChange={(value) => setSelectedRoleId(value)}
            style={{ width: '100%' }}
            notFoundContent={
              loadingRoles ? <Spin size="small" /> : 'Không có vai trò nào khả dụng'
            }
          >
            {roles
              .filter((r) => r.id !== member?.project_role_id) // Loại bỏ vai trò hiện tại - Exclude current role
              .map((role) => (
                <Option key={role.id} value={role.id}>
                  <Space>
                    <TeamOutlined />
                    <span>{role.name}</span>
                    {role.description && (
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        – {role.description}
                      </Text>
                    )}
                  </Space>
                </Option>
              ))}
          </Select>
        </Spin>
      )}
    </Modal>
  );
};

export default ChangeMemberRoleModal;