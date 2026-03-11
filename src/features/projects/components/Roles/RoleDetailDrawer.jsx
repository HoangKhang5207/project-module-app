import React, { useState, useEffect } from 'react';
import {
  Drawer,
  Descriptions,
  Tag,
  Spin,
  Typography,
  Space,
  message,
  Divider,
  List,
  Empty,
  Collapse,
  Badge,
} from 'antd';
import {
  SafetyCertificateOutlined,
  CrownOutlined,
  LockOutlined,
  CheckCircleFilled,
} from '@ant-design/icons';
import { projectRoleApi } from '../../api';
import {
  SYSTEM_ROLES,
  PERMISSION_GROUPS,
  PERMISSION_GROUP_COLOR,
} from '../../constants';

const { Title, Text } = Typography;
const { Panel } = Collapse;

/**
 * RoleDetailDrawer Component - Drawer xem chi tiết vai trò dự án
 * Drawer for viewing detailed role information and its permissions
 *
 * Maps to: GET /api/v1/projects/{projectId}/roles/{roleId}
 * Backend: ProjectController.getProjectRole() → ProjectService.getProjectRole()
 *
 * RBAC: Cần quyền projects:role:detail
 *
 * Hiển thị:
 * - Thông tin vai trò: id, projectId, name, description
 * - Vai trò hệ thống hay custom
 * - Danh sách permissions được nhóm theo module chức năng
 *
 * @param {Object} props
 * @param {boolean} props.visible - Trạng thái hiển thị drawer
 * @param {number} props.projectId - ID dự án
 * @param {number} props.roleId - ID vai trò cần xem
 * @param {Function} props.onClose - Callback khi đóng drawer
 */
const RoleDetailDrawer = ({ visible, projectId, roleId, onClose }) => {
  /** Dữ liệu chi tiết vai trò - Role detail data */
  const [roleDetail, setRoleDetail] = useState(null);

  /** Trạng thái loading - Loading state */
  const [loading, setLoading] = useState(false);

  // ============================================================
  // DATA LOADING
  // ============================================================

  /**
   * Load chi tiết vai trò khi mở drawer
   * Fetch role detail when drawer opens
   *
   * API: GET /api/v1/projects/{projectId}/roles/{roleId}
   * Trả về ProjectRoleResponse:
   * - id: Long
   * - projectId: Long
   * - name: String
   * - description: String
   * - permissions: List<PermissionResponse> (id, name, description)
   */
  useEffect(() => {
    if (visible && projectId && roleId) {
      loadRoleDetail();
    }
  }, [visible, projectId, roleId]);

  const loadRoleDetail = async () => {
    setLoading(true);
    try {
      const response = await projectRoleApi.getRoleDetail(projectId, roleId);
      setRoleDetail(response.data);
    } catch (error) {
      console.error('Load role detail error:', error);
      message.error('Không thể tải chi tiết vai trò.');
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // COMPUTED VALUES
  // ============================================================

  /**
   * Kiểm tra vai trò có phải hệ thống không
   * Check if role is a system default role
   */
  const isSystemRole =
    roleDetail?.name === SYSTEM_ROLES.LEADER ||
    roleDetail?.name === SYSTEM_ROLES.MEMBER;

  /**
   * Lấy icon và màu phù hợp với vai trò
   * Get appropriate icon and color for the role
   */
  const getRoleIcon = () => {
    if (roleDetail?.name === SYSTEM_ROLES.LEADER) {
      return <CrownOutlined style={{ color: '#faad14', fontSize: 24 }} />;
    }
    if (roleDetail?.name === SYSTEM_ROLES.MEMBER) {
      return <LockOutlined style={{ color: '#8c8c8c', fontSize: 24 }} />;
    }
    return <SafetyCertificateOutlined style={{ color: '#722ed1', fontSize: 24 }} />;
  };

  const getRoleTagColor = () => {
    if (roleDetail?.name === SYSTEM_ROLES.LEADER) return 'red';
    if (roleDetail?.name === SYSTEM_ROLES.MEMBER) return 'blue';
    return 'purple';
  };

  /**
   * Nhóm permissions theo module chức năng (dùng lại logic từ CreateRoleModal)
   * Group role's permissions by functional module
   *
   * Chỉ nhóm những permissions mà vai trò này SỞ HỮU (không phải tất cả permissions hệ thống)
   * Only group permissions that THIS ROLE has (not all system permissions)
   *
   * @returns {Array<{ groupKey, label, color, permissions: Array }>}
   */
  const getGroupedRolePermissions = () => {
    if (!roleDetail?.permissions || roleDetail.permissions.length === 0) {
      return [];
    }

    const rolePerms = roleDetail.permissions;
    const grouped = [];
    const assignedIds = new Set();

    // Duyệt từng nhóm đã định nghĩa sẵn
    // Iterate through predefined permission groups
    Object.entries(PERMISSION_GROUPS).forEach(([groupKey, groupConfig]) => {
      const matchedPermissions = rolePerms.filter((perm) =>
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
    // Remaining permissions → "Other"
    const ungrouped = rolePerms.filter((p) => !assignedIds.has(p.id));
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
  // RENDER
  // ============================================================

  const groupedPermissions = getGroupedRolePermissions();

  return (
    <Drawer
      title={
        <Space>
          {getRoleIcon()}
          <span>Chi tiết vai trò</span>
        </Space>
      }
      open={visible}
      onClose={() => {
        setRoleDetail(null);
        onClose();
      }}
      width={520}
      destroyOnClose
    >
      <Spin spinning={loading}>
        {roleDetail ? (
          <div>
            {/* ============================================================ */}
            {/* THÔNG TIN CƠ BẢN - BASIC INFORMATION                       */}
            {/* ============================================================ */}

            {/* Header: Tên + Tag hệ thống */}
            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              {getRoleIcon()}
              <Title level={4} style={{ margin: '8px 0 4px 0' }}>
                {roleDetail.name}
              </Title>
              <Space>
                <Tag color={getRoleTagColor()}>
                  {roleDetail.name}
                </Tag>
                {isSystemRole && (
                  <Tag color="default">
                    <LockOutlined /> Vai trò hệ thống
                  </Tag>
                )}
              </Space>
            </div>

            <Descriptions
              bordered
              column={1}
              size="small"
              labelStyle={{ fontWeight: 'bold', width: 140 }}
            >
              <Descriptions.Item label="ID Vai trò">
                {roleDetail.id}
              </Descriptions.Item>
              <Descriptions.Item label="ID Dự án">
                {roleDetail.projectId}
              </Descriptions.Item>
              <Descriptions.Item label="Tên vai trò">
                <Text strong>{roleDetail.name}</Text>
              </Descriptions.Item>
              <Descriptions.Item label="Mô tả">
                {roleDetail.description || (
                  <Text type="secondary" italic>
                    Không có mô tả
                  </Text>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Loại vai trò">
                {isSystemRole ? (
                  <Tag color="warning">
                    <LockOutlined /> Hệ thống (không thể sửa/xóa)
                  </Tag>
                ) : (
                  <Tag color="purple">Tùy chỉnh (Custom)</Tag>
                )}
              </Descriptions.Item>
              <Descriptions.Item label="Tổng quyền">
                <Badge
                  count={roleDetail.permissions?.length || 0}
                  showZero
                  style={{
                    backgroundColor:
                      (roleDetail.permissions?.length || 0) > 0
                        ? '#52c41a'
                        : '#d9d9d9',
                  }}
                />
              </Descriptions.Item>
            </Descriptions>

            <Divider />

            {/* ============================================================ */}
            {/* DANH SÁCH QUYỀN HẠN - PERMISSIONS LIST                     */}
            {/* ============================================================ */}

            <Title level={5}>
              <SafetyCertificateOutlined /> Quyền hạn ({roleDetail.permissions?.length || 0})
            </Title>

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
                        <Tag color={group.color}>{group.label}</Tag>
                        <Badge
                          count={group.permissions.length}
                          style={{
                            backgroundColor: '#f0f0f0',
                            color: '#666',
                            fontSize: 11,
                          }}
                        />
                      </Space>
                    }
                  >
                    <List
                      size="small"
                      dataSource={group.permissions}
                      renderItem={(perm) => (
                        <List.Item style={{ padding: '6px 0' }}>
                          <Space>
                            <CheckCircleFilled
                              style={{ color: '#52c41a', fontSize: 14 }}
                            />
                            <div>
                              <Text code style={{ fontSize: 12 }}>
                                {perm.name}
                              </Text>
                              {perm.description && (
                                <div>
                                  <Text
                                    type="secondary"
                                    style={{ fontSize: 11 }}
                                  >
                                    {perm.description}
                                  </Text>
                                </div>
                              )}
                            </div>
                          </Space>
                        </List.Item>
                      )}
                    />
                  </Panel>
                ))}
              </Collapse>
            ) : (
              <Empty
                description="Vai trò này chưa được gán quyền nào"
                image={Empty.PRESENTED_IMAGE_SIMPLE}
              />
            )}
          </div>
        ) : (
          <Empty description="Không có dữ liệu" />
        )}
      </Spin>
    </Drawer>
  );
};

export default RoleDetailDrawer;