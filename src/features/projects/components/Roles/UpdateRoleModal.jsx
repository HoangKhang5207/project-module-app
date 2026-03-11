import React, { useState, useEffect } from 'react';
import {
  Modal,
  Form,
  Input,
  message,
  Spin,
  Checkbox,
  Collapse,
  Tag,
  Space,
  Typography,
  Alert,
  Badge,
  Descriptions,
} from 'antd';
import {
  SafetyCertificateOutlined,
  EditOutlined,
} from '@ant-design/icons';
import { projectRoleApi } from '../../api';
import axiosInstance from '../../api/axiosInstance';
import { PERMISSION_GROUPS, PERMISSION_GROUP_COLOR, SYSTEM_ROLES } from '../../constants';

const { TextArea } = Input;
const { Panel } = Collapse;
const { Text } = Typography;

/**
 * UpdateRoleModal Component - Modal cập nhật vai trò trong dự án
 * Modal for updating a custom role in the project
 *
 * Maps to: PUT /api/v1/projects/{projectId}/roles/{roleId}
 * Backend: ProjectController.updateRole() → ProjectService.updateProjectRole()
 *
 * Business Rules (từ ProjectService.updateProjectRole):
 * - KHÔNG cho sửa vai trò hệ thống ("Trưởng dự án", "Thành viên")
 *   → Backend throw ACCESS_DENIED
 *   → FE đã ẩn nút Edit cho vai trò hệ thống (RoleListTab)
 *   → Modal này CHỈ được mở cho custom roles
 * - Nếu đổi tên, tên mới KHÔNG được trùng với vai trò khác trong dự án
 * - Dự án phải ACTIVE
 * - Body: ProjectRoleRequest { name, description, permission_ids: List<Long> }
 * RBAC: projects:role:update
 *
 * @param {Object} props
 * @param {boolean} props.visible - Trạng thái hiển thị modal
 * @param {number} props.projectId - ID dự án
 * @param {Object} props.role - ProjectRoleResponse của vai trò đang cập nhật
 * @param {Function} props.onCancel - Callback khi đóng modal
 * @param {Function} props.onSuccess - Callback khi cập nhật thành công
 */
const UpdateRoleModal = ({ visible, projectId, role, onCancel, onSuccess }) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  /**
   * Danh sách tất cả permissions từ hệ thống (load từ API)
   * All system permissions loaded from API
   */
  const [allPermissions, setAllPermissions] = useState([]);
  const [loadingPermissions, setLoadingPermissions] = useState(false);

  /**
   * Các permissions đã chọn (lưu IDs)
   * Selected permission IDs
   */
  const [selectedPermissionIds, setSelectedPermissionIds] = useState([]);

  // ============================================================
  // DATA LOADING
  // ============================================================

  /**
   * Load permissions và populate form khi mở modal
   * Load permissions and populate form when modal opens
   */
  useEffect(() => {
    if (visible && role) {
      loadAllPermissions();
      populateForm();
    }
  }, [visible, role]);

  /**
   * Populate form với dữ liệu vai trò hiện tại
   * Fill form with current role data
   *
   * Lấy permission IDs từ role.permissions (nếu có)
   * Extract permission IDs from role.permissions (if available)
   */
  const populateForm = () => {
    if (!role) return;

    form.setFieldsValue({
      name: role.name,
      description: role.description || '',
    });

    // Lấy danh sách permission IDs hiện tại từ role entity
    // Extract current permission IDs from role response
    // ProjectRoleResponse.permissions = List<PermissionResponse>
    // PermissionResponse có field: id, name, description (từ PermissionMapper)
    const currentPermIds = (role.permissions || []).map((p) => p.id);
    setSelectedPermissionIds(currentPermIds);
  };

  /**
   * Lấy danh sách tất cả permissions từ API
   * Fetch all available permissions from API
   *
   * API: GET /api/v1/permissions
   * Trả về danh sách PermissionEntity { id, name, description }
   */
  const loadAllPermissions = async () => {
    setLoadingPermissions(true);
    try {
      const response = await axiosInstance.get('/api/v1/permissions');
      setAllPermissions(response.data || []);
    } catch (error) {
      console.error('Load permissions error:', error);
      message.error('Không thể tải danh sách quyền hạn.');
    } finally {
      setLoadingPermissions(false);
    }
  };

  // ============================================================
  // PERMISSION GROUPING (REUSE logic từ CreateRoleModal)
  // ============================================================

  /**
   * Nhóm permissions theo module chức năng
   * Group permissions by functional module
   *
   * Logic giống CreateRoleModal: duyệt PERMISSION_GROUPS,
   * match với permissions từ API, phần còn lại → "Khác"
   *
   * @returns {Array<{ groupKey, label, color, permissions: Array }>}
   */
  const getGroupedPermissions = () => {
    const grouped = [];
    const assignedIds = new Set();

    Object.entries(PERMISSION_GROUPS).forEach(([groupKey, groupConfig]) => {
      const matchedPermissions = allPermissions.filter((perm) =>
        groupConfig.permissions.includes(perm.name)
      );

      if (matchedPermissions.length > 0) {
        matchedPermissions.forEach((p) => assignedIds.add(p.id));
        grouped.push({
          groupKey,
          label: groupConfig.label,
          color: PERMISSION_GROUP_COLOR[groupKey] || 'default',
          permissions: matchedPermissions,
        });
      }
    });

    // Permissions không thuộc nhóm nào → "Khác"
    // Ungrouped permissions → "Other"
    const ungrouped = allPermissions.filter((p) => !assignedIds.has(p.id));
    if (ungrouped.length > 0) {
      grouped.push({
        groupKey: 'OTHER',
        label: 'Khác / Other',
        color: 'default',
        permissions: ungrouped,
      });
    }

    return grouped;
  };

  // ============================================================
  // PERMISSION TOGGLE HANDLERS
  // ============================================================

  /**
   * Toggle chọn/bỏ chọn một permission
   * Toggle a single permission selection
   */
  const handlePermissionToggle = (permissionId, checked) => {
    setSelectedPermissionIds((prev) => {
      if (checked) {
        return [...prev, permissionId];
      }
      return prev.filter((id) => id !== permissionId);
    });
  };

  /**
   * Toggle chọn/bỏ tất cả permissions trong một nhóm
   * Toggle all permissions in a group
   */
  const handleGroupToggle = (groupPermissions, checked) => {
    const groupIds = groupPermissions.map((p) => p.id);
    setSelectedPermissionIds((prev) => {
      if (checked) {
        const newSet = new Set([...prev, ...groupIds]);
        return [...newSet];
      }
      return prev.filter((id) => !groupIds.includes(id));
    });
  };

  /**
   * Kiểm tra toàn bộ group đã check hết chưa
   * Check if all permissions in group are selected
   */
  const isGroupAllChecked = (groupPermissions) => {
    return groupPermissions.every((p) => selectedPermissionIds.includes(p.id));
  };

  /**
   * Kiểm tra trạng thái indeterminate của group
   * Check group indeterminate state
   */
  const isGroupIndeterminate = (groupPermissions) => {
    const checkedCount = groupPermissions.filter((p) =>
      selectedPermissionIds.includes(p.id)
    ).length;
    return checkedCount > 0 && checkedCount < groupPermissions.length;
  };

  // ============================================================
  // EVENT HANDLERS
  // ============================================================

  /**
   * Xử lý submit form cập nhật vai trò
   * Handle form submission to update role
   *
   * API: PUT /api/v1/projects/{projectId}/roles/{roleId}
   * Body: { name: String, description: String, permission_ids: List<Long> }
   *
   * Backend validation (ProjectService.updateProjectRole):
   * 1. Vai trò phải tồn tại và thuộc dự án
   * 2. KHÔNG cho sửa vai trò hệ thống (đã ẩn nút Edit ở FE)
   * 3. Nếu đổi tên → check trùng tên trong dự án
   * 4. Check permission_ids hợp lệ (count phải khớp DB)
   */
  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();

      // Validate: Phải chọn ít nhất 1 permission
      // Validation: At least 1 permission must be selected
      if (selectedPermissionIds.length === 0) {
        message.error('Vai trò phải có ít nhất một quyền hạn!');
        return;
      }

      setLoading(true);

      // Chuẩn bị payload theo ProjectRoleRequest DTO
      // Prepare payload matching ProjectRoleRequest DTO
      const payload = {
        name: values.name.trim(),
        description: values.description?.trim() || null,
        permissionIds: selectedPermissionIds,
      };

      await projectRoleApi.updateRole(projectId, role.id, payload);
      message.success(`Cập nhật vai trò "${values.name}" thành công!`);
      onSuccess?.();
    } catch (error) {
      if (error.errorFields) return; // Form validation error

      console.error('Update role error:', error);
      const errorMsg =
        error.response?.data?.message || 'Không thể cập nhật vai trò.';
      message.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Xử lý đóng modal - Reset states
   * Handle modal close - Reset states
   */
  const handleCancel = () => {
    form.resetFields();
    setSelectedPermissionIds([]);
    onCancel();
  };

  // ============================================================
  // RENDER
  // ============================================================

  const groupedPermissions = getGroupedPermissions();

  /**
   * Tính số lượng permissions đã thay đổi so với ban đầu
   * Calculate number of permission changes compared to original
   */
  const originalPermIds = new Set((role?.permissions || []).map((p) => p.id));
  const currentPermIds = new Set(selectedPermissionIds);
  const addedCount = selectedPermissionIds.filter((id) => !originalPermIds.has(id)).length;
  const removedCount = [...originalPermIds].filter((id) => !currentPermIds.has(id)).length;

  return (
    <Modal
      title={
        <Space>
          <EditOutlined />
          <span>Cập nhật vai trò: {role?.name}</span>
        </Space>
      }
      open={visible}
      onOk={handleSubmit}
      onCancel={handleCancel}
      confirmLoading={loading}
      okText="Lưu thay đổi"
      cancelText="Hủy"
      width={700}
      destroyOnClose
      maskClosable={false}
    >
      {/* Thông tin vai trò hiện tại - Current role info */}
      <Descriptions
        bordered
        column={1}
        size="small"
        style={{ marginBottom: 16 }}
      >
        <Descriptions.Item label="ID Vai trò">
          {role?.id}
        </Descriptions.Item>
        <Descriptions.Item label="Tên hiện tại">
          <Tag color="purple">{role?.name}</Tag>
        </Descriptions.Item>
        <Descriptions.Item label="Số quyền hiện tại">
          {role?.permissions?.length || 0} quyền
        </Descriptions.Item>
      </Descriptions>

      {/* Thông báo thay đổi permissions */}
      {/* Permission changes notification */}
      {(addedCount > 0 || removedCount > 0) && (
        <Alert
          type="info"
          showIcon
          message="Thay đổi quyền hạn"
          description={
            <Space>
              {addedCount > 0 && (
                <Tag color="green">+{addedCount} quyền thêm mới</Tag>
              )}
              {removedCount > 0 && (
                <Tag color="red">-{removedCount} quyền bị gỡ</Tag>
              )}
            </Space>
          }
          style={{ marginBottom: 16 }}
        />
      )}

      <Form form={form} layout="vertical" requiredMark="optional">
        {/* Tên vai trò - Role Name */}
        <Form.Item
          name="name"
          label="Tên vai trò / Role Name"
          rules={[
            { required: true, message: 'Vui lòng nhập tên vai trò!' },
            { max: 100, message: 'Tên vai trò tối đa 100 ký tự.' },
            {
              validator: (_, value) => {
                if (
                  value &&
                  (value.trim() === SYSTEM_ROLES.LEADER ||
                    value.trim() === SYSTEM_ROLES.MEMBER)
                ) {
                  return Promise.reject(
                    new Error('Không được đặt trùng tên vai trò hệ thống!')
                  );
                }
                return Promise.resolve();
              },
            },
          ]}
        >
          <Input
            placeholder="Ví dụ: Kiểm soát viên, Thư ký dự án..."
            maxLength={100}
            showCount
          />
        </Form.Item>

        {/* Mô tả - Description */}
        <Form.Item
          name="description"
          label="Mô tả / Description"
        >
          <TextArea
            placeholder="Mô tả công việc/phạm vi của vai trò này..."
            rows={3}
            maxLength={500}
            showCount
          />
        </Form.Item>

        {/* Phân quyền - Permissions selection */}
        <Form.Item
          label={`Quyền hạn / Permissions (Đã chọn: ${selectedPermissionIds.length})`}
          required
          validateStatus={selectedPermissionIds.length === 0 ? 'error' : ''}
          help={selectedPermissionIds.length === 0 ? 'Vai trò phải có ít nhất một quyền hạn' : ''}
        >
          <Spin spinning={loadingPermissions}>
            {groupedPermissions.length > 0 ? (
              <Collapse
                defaultActiveKey={groupedPermissions.map((g) => g.groupKey)}
                bordered
                size="small"
              >
                {groupedPermissions.map((group) => (
                  <Panel
                    key={group.groupKey}
                    header={
                      <Space>
                        {/* Checkbox chọn tất cả nhóm - Select all in group */}
                        <Checkbox
                          checked={isGroupAllChecked(group.permissions)}
                          indeterminate={isGroupIndeterminate(group.permissions)}
                          onChange={(e) => {
                            e.stopPropagation();
                            handleGroupToggle(group.permissions, e.target.checked);
                          }}
                          onClick={(e) => e.stopPropagation()}
                        />
                        <Tag color={group.color}>{group.label}</Tag>
                        <Badge
                          count={`${group.permissions.filter((p) => selectedPermissionIds.includes(p.id)).length}/${group.permissions.length}`}
                          style={{
                            backgroundColor: '#f0f0f0',
                            color: '#666',
                            fontSize: 11,
                          }}
                        />
                      </Space>
                    }
                  >
                    {/* Danh sách permissions trong nhóm */}
                    {/* Permissions list within the group */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
                        gap: 8,
                      }}
                    >
                      {group.permissions.map((perm) => (
                        <Checkbox
                          key={perm.id}
                          checked={selectedPermissionIds.includes(perm.id)}
                          onChange={(e) =>
                            handlePermissionToggle(perm.id, e.target.checked)
                          }
                        >
                          <div>
                            <Text code style={{ fontSize: 12 }}>
                              {perm.name}
                            </Text>
                            {perm.description && (
                              <div>
                                <Text
                                  type="secondary"
                                  style={{ fontSize: 11, lineHeight: '16px' }}
                                >
                                  {perm.description}
                                </Text>
                              </div>
                            )}
                          </div>
                        </Checkbox>
                      ))}
                    </div>
                  </Panel>
                ))}
              </Collapse>
            ) : (
              <Text type="secondary">
                {loadingPermissions
                  ? 'Đang tải permissions...'
                  : 'Không có permissions nào khả dụng.'}
              </Text>
            )}
          </Spin>
        </Form.Item>
      </Form>
    </Modal>
  );
};

export default UpdateRoleModal;