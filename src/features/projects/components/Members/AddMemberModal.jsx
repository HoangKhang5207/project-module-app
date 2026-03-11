import React, { useState, useEffect } from 'react';
import {
  Modal,
  Form,
  Select,
  message,
  Spin,
  Alert,
  Typography,
  Space,
  Tag,
} from 'antd';
import { UserAddOutlined, TeamOutlined, UserOutlined } from '@ant-design/icons';
import { projectMemberApi, projectRoleApi } from '../../api';
import axiosInstance from '../../api/axiosInstance';
import { SYSTEM_ROLES } from '../../constants';

const { Option } = Select;
const { Text } = Typography;

/**
 * AddMemberModal Component - Modal thêm thành viên vào dự án
 * Modal for adding a new member to the project
 *
 * Maps to: POST /api/v1/projects/{projectId}/members
 * Backend: ProjectController.addMember() → ProjectService.addMemberToProject()
 *
 * Business Rules (từ ProjectService.addMemberToProject):
 * - User phải cùng organization với dự án
 * - Không cho trùng thành viên (existsByUserIdAndProjectIdAndStatus)
 * - Dự án phải ở trạng thái ACTIVE
 * - Vai trò (project_role_id) phải thuộc cùng dự án
 * RBAC: Cần quyền projects:member:add
 *
 * @param {Object} props
 * @param {boolean} props.visible - Trạng thái hiển thị modal
 * @param {number} props.projectId - ID dự án
 * @param {Array} props.existingMembers - Danh sách thành viên hiện tại (để loại trừ khi chọn user)
 * @param {Function} props.onCancel - Callback khi đóng modal
 * @param {Function} props.onSuccess - Callback khi thêm thành viên thành công
 */
const AddMemberModal = ({ visible, projectId, organizationId, existingMembers = [], onCancel, onSuccess }) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  /** Danh sách users trong tổ chức (để chọn) - Organization users list */
  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  /** Danh sách vai trò trong dự án - Project roles list */
  const [roles, setRoles] = useState([]);
  const [loadingRoles, setLoadingRoles] = useState(false);

  // ============================================================
  // DATA LOADING
  // ============================================================

  /**
   * Load danh sách users và roles khi mở modal
   * Load users and roles when modal opens
   */
  useEffect(() => {
    if (visible && projectId && organizationId) {
      loadOrganizationUsers();
      loadProjectRoles();
    }
  }, [visible, projectId, organizationId]);

  /**
   * Lấy danh sách users trong tổ chức
   * Fetch users from the same organization
   *
   * API: GET /api/v1/users/{organizationId}
   * Sử dụng UserService.getAllUsersBelongToTheSameOrganization() để lấy users cùng org
   * Backend sẽ tự lọc theo org của user hiện tại
   */
  const loadOrganizationUsers = async () => {
    setLoadingUsers(true);
    try {
      // Gọi API lấy danh sách users
      // Call API to get users list
      const response = await axiosInstance.get(`/api/v1/users/${organizationId}`);
      const allUsers = response.data || [];

      // Lọc bỏ những user đã là thành viên dự án
      // Filter out users who are already project members
      const existingUserIds = new Set(existingMembers.map((m) => m.user_id));
      const availableUsers = allUsers.filter((u) => !existingUserIds.has(u.id));

      setUsers(availableUsers);
    } catch (error) {
      console.error('Load organization users error:', error);
      message.error('Không thể tải danh sách người dùng.');
    } finally {
      setLoadingUsers(false);
    }
  };

  /**
   * Lấy danh sách vai trò trong dự án
   * Fetch project roles
   *
   * API: GET /api/v1/projects/{projectId}/roles
   * Backend: ProjectService.getProjectRoles() trả về List<ProjectRoleResponse>
   * RBAC: Cần quyền projects:role:read
   */
  const loadProjectRoles = async () => {
    setLoadingRoles(true);
    try {
      const response = await projectRoleApi.getRoles(projectId);
      const allRoles = response.data || [];

      // Lọc bỏ vai trò "Trưởng dự án" - Không cho thêm Leader trực tiếp
      // Filter out "Leader" role - Cannot assign Leader directly, use Transfer Leadership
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
   * Xử lý submit form thêm thành viên
   * Handle form submission to add member
   *
   * API: POST /api/v1/projects/{projectId}/members
   * Body: { user_id: Long, project_role_id: Long }
   * Backend sẽ validate:
   * - User phải cùng org
   * - Không trùng member
   * - Vai trò phải thuộc dự án
   */
  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();

      setLoading(true);

      // Chuẩn bị payload theo ProjectMemberRequest trong Backend
      // Prepare payload matching ProjectMemberRequest in Backend
      const payload = {
        user_id: values.userId,
        project_role_id: values.projectRoleId,
      };

      await projectMemberApi.addMember(projectId, payload);
      message.success('Đã thêm thành viên vào dự án thành công!');
      form.resetFields();
      onSuccess?.();
    } catch (error) {
      if (error.errorFields) {
        // Form validation error - Lỗi validate form
        return;
      }
      console.error('Add member error:', error);
      const errorMsg =
        error.response?.data?.message || 'Không thể thêm thành viên.';
      message.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Xử lý đóng modal - Reset form
   * Handle modal close - Reset form
   */
  const handleCancel = () => {
    form.resetFields();
    onCancel();
  };

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <Modal
      title={
        <Space>
          <UserAddOutlined />
          <span>Thêm thành viên vào dự án</span>
        </Space>
      }
      open={visible}
      onOk={handleSubmit}
      onCancel={handleCancel}
      confirmLoading={loading}
      okText="Thêm thành viên"
      cancelText="Hủy"
      width={520}
      destroyOnClose
      maskClosable={false}
    >
      {/* Thông báo hướng dẫn - Instruction alert */}
      <Alert
        type="info"
        showIcon
        message="Lưu ý"
        description={
          <div>
            <div>• Chỉ có thể thêm người dùng thuộc cùng tổ chức với dự án.</div>
            <div>• Không thêm được người đã là thành viên.</div>
            <div>
              • Để gán vai trò <Text strong>Trưởng dự án</Text>, hãy sử dụng
              chức năng <Text strong>"Chuyển quyền"</Text>.
            </div>
          </div>
        }
        style={{ marginBottom: 16 }}
      />

      <Spin spinning={loadingUsers || loadingRoles}>
        <Form
          form={form}
          layout="vertical"
          requiredMark="optional"
        >
          {/* Chọn người dùng - Select user */}
          <Form.Item
            name="userId"
            label="Người dùng / User"
            rules={[
              { required: true, message: 'Vui lòng chọn người dùng!' },
            ]}
          >
            <Select
              showSearch
              placeholder="Tìm và chọn người dùng..."
              optionFilterProp="label"
              filterOption={(input, option) =>
                (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
              }
              notFoundContent={
                loadingUsers ? <Spin size="small" /> : 'Không tìm thấy người dùng'
              }
              options={users.map((user) => ({
                value: user.id,
                label: `${user.firstName + ' ' + user.lastName || user.lastName + ' ' + user.firstName} (${user.email})`,
              }))}
              suffixIcon={<UserOutlined />}
            />
          </Form.Item>

          {/* Chọn vai trò - Select role */}
          <Form.Item
            name="projectRoleId"
            label="Vai trò trong dự án / Project Role"
            rules={[
              { required: true, message: 'Vui lòng chọn vai trò!' },
            ]}
          >
            <Select
              placeholder="Chọn vai trò cho thành viên..."
              notFoundContent={
                loadingRoles ? <Spin size="small" /> : 'Chưa có vai trò nào'
              }
            >
              {roles.map((role) => (
                <Option key={role.id} value={role.id}>
                  <Space>
                    <TeamOutlined />
                    <span>{role.name}</span>
                    {role.description && (
                      <Tag color="default" style={{ fontSize: 11 }}>
                        {role.description}
                      </Tag>
                    )}
                  </Space>
                </Option>
              ))}
            </Select>
          </Form.Item>
        </Form>
      </Spin>
    </Modal>
  );
};

export default AddMemberModal;