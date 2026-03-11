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
} from 'antd';
import {
  SafetyCertificateOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import { projectRoleApi } from '../../api';
import axiosInstance from '../../api/axiosInstance';
import { PERMISSION_GROUPS, PERMISSION_GROUP_COLOR } from '../../constants';

const { TextArea } = Input;
const { Panel } = Collapse;
const { Text } = Typography;

/**
 * CreateRoleModal Component - Modal tạo vai trò mới cho dự án
 * Modal for creating a new role in the project
 *
 * Maps to: POST /api/v1/projects/{projectId}/roles
 * Backend: ProjectController.createProjectRole() → ProjectService.createProjectRole()
 *
 * Business Rules (từ ProjectService.createProjectRole):
 * - Tên vai trò phải unique trong dự án (trùng tên → reject)
 * - Không cho đặt tên trùng vai trò mặc định ("Trưởng dự án", "Thành viên")
 * - Dự án phải ACTIVE
 * - Body: ProjectRoleRequest { name, description, permission_ids: List<Long> }
 * RBAC: projects:role:create
 *
 * @param {Object} props
 * @param {boolean} props.visible - Trạng thái hiển thị modal
 * @param {number} props.projectId - ID dự án
 * @param {Function} props.onCancel - Callback khi đóng modal
 * @param {Function} props.onSuccess - Callback khi tạo vai trò thành công
 */
const CreateRoleModal = ({ visible, projectId, onCancel, onSuccess }) => {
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
   * Load danh sách tất cả permissions từ API khi mở modal
   * Load all available permissions from API when modal opens
   *
   * API: GET /api/v1/permissions hoặc tương tự
   * Backend: PermissionAdminController → PermissionService
   * Trả về danh sách PermissionEntity { id, name, description }
   */
  useEffect(() => {
    if (visible) {
      loadAllPermissions();
      // Reset form và selected permissions khi mở mới
      form.resetFields();
      setSelectedPermissionIds([]);
    }
  }, [visible]);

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
  // PERMISSION GROUPING
  // ============================================================

  /**
   * Nhóm permissions theo module chức năng (dựa trên PERMISSION_GROUPS constant)
   * Group permissions by functional module
   *
   * Logic: Duyệt PERMISSION_GROUPS, với mỗi group kiểm tra xem permission name
   * có match với bất kỳ permission nào từ API không.
   * Nếu permission từ API KHÔNG thuộc group nào → xếp vào "Khác" (Other)
   *
   * @returns {Array<{ groupKey, label, color, permissions: Array }>}
   */
  const getGroupedPermissions = () => {
    const grouped = [];
    const assignedIds = new Set(); // Track permissions đã được gán vào group

    // Duyệt từng nhóm đã định nghĩa sẵn
    // Iterate through predefined groups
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

    // Các permissions không thuộc nhóm nào → nhóm "Khác"
    // Permissions not in any predefined group → "Other" group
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
  // EVENT HANDLERS
  // ============================================================

  /**
   * Xử lý toggle chọn/bỏ chọn một permission
   * Handle toggling a single permission selection
   *
   * @param {number} permissionId - ID permission
   * @param {boolean} checked - Trạng thái checked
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
   * Xử lý chọn/bỏ chọn tất cả permissions trong một nhóm
   * Handle select all / deselect all permissions in a group
   *
   * @param {Array} groupPermissions - Danh sách permissions trong nhóm
   * @param {boolean} checked - true = chọn tất cả, false = bỏ tất cả
   */
  const handleGroupToggle = (groupPermissions, checked) => {
    const groupIds = groupPermissions.map((p) => p.id);
    setSelectedPermissionIds((prev) => {
      if (checked) {
        // Thêm tất cả IDs của group (tránh trùng)
        const newSet = new Set([...prev, ...groupIds]);
        return [...newSet];
      }
      // Loại bỏ tất cả IDs của group
      return prev.filter((id) => !groupIds.includes(id));
    });
  };

  /**
   * Kiểm tra xem toàn bộ group đã được check hết chưa
   * Check if all permissions in a group are selected
   *
   * @param {Array} groupPermissions - Danh sách permissions trong nhóm
   * @returns {boolean}
   */
  const isGroupAllChecked = (groupPermissions) => {
    return groupPermissions.every((p) => selectedPermissionIds.includes(p.id));
  };

  /**
   * Kiểm tra xem group có ít nhất 1 permission được check không (indeterminate state)
   * Check if at least one permission in the group is selected (indeterminate)
   *
   * @param {Array} groupPermissions
   * @returns {boolean}
   */
  const isGroupIndeterminate = (groupPermissions) => {
    const checkedCount = groupPermissions.filter((p) =>
      selectedPermissionIds.includes(p.id)
    ).length;
    return checkedCount > 0 && checkedCount < groupPermissions.length;
  };

  /**
   * Xử lý submit form tạo vai trò mới
   * Handle form submission to create new role
   *
   * API: POST /api/v1/projects/{projectId}/roles
   * Body: { name: String, description: String, permission_ids: List<Long> }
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

      await projectRoleApi.createRole(projectId, payload);
      message.success(`Tạo vai trò "${values.name}" thành công!`);
      form.resetFields();
      setSelectedPermissionIds([]);
      onSuccess?.();
    } catch (error) {
      if (error.errorFields) return; // Form validation error

      console.error('Create role error:', error);
      const errorMsg =
        error.response?.data?.message || 'Không thể tạo vai trò.';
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
    setSelectedPermissionIds([]);
    onCancel();
  };

  // ============================================================
  // RENDER
  // ============================================================

  const groupedPermissions = getGroupedPermissions();

  return (
    <Modal
      title={
        <Space>
          <PlusOutlined />
          <span>Tạo vai trò mới cho dự án</span>
        </Space>
      }
      open={visible}
      onOk={handleSubmit}
      onCancel={handleCancel}
      confirmLoading={loading}
      okText="Tạo vai trò"
      cancelText="Hủy"
      width={700}
      destroyOnClose
      maskClosable={false}
    >
      {/* Thông báo hướng dẫn - Instruction alert */}
      <Alert
        type="info"
        showIcon
        message="Hướng dẫn"
        description={
          <div>
            <div>• Tên vai trò phải duy nhất trong dự án.</div>
            <div>• Không thể đặt trùng tên "Trưởng dự án" hoặc "Thành viên".</div>
            <div>• Chọn các quyền phù hợp với chức năng của vai trò.</div>
          </div>
        }
        style={{ marginBottom: 16 }}
      />

      <Form form={form} layout="vertical" requiredMark="optional">
        {/* Tên vai trò - Role Name */}
        <Form.Item
          name="name"
          label="Tên vai trò / Role Name"
          rules={[
            { required: true, message: 'Vui lòng nhập tên vai trò!' },
            { max: 255, message: 'Tên vai trò tối đa 255 ký tự.' },
            {
              validator: (_, value) => {
                if (
                  value &&
                  (value.trim() === 'Trưởng dự án' || value.trim() === 'Thành viên')
                ) {
                  return Promise.reject(
                    new Error('Không được đặt trùng tên vai trò mặc định!')
                  );
                }
                return Promise.resolve();
              },
            },
          ]}
        >
          <Input
            placeholder="Ví dụ: Kiểm soát viên, Thư ký dự án..."
            maxLength={255}
            showCount
          />
        </Form.Item>

        {/* Mô tả - Description */}
        <Form.Item
          name="description"
          label="Mô tả / Description"
          rules={[{ max: 500, message: 'Mô tả tối đa 500 ký tự.' }]}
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
                        {/* Checkbox chọn tất cả nhóm - Select all in group checkbox */}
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

export default CreateRoleModal;