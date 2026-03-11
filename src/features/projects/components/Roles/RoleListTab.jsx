import React, { useState, useEffect, useCallback } from 'react';
import {
  Table,
  Button,
  Space,
  Tag,
  Popconfirm,
  message,
  Typography,
  Tooltip,
  Card,
  Row,
  Col,
  Badge,
} from 'antd';
import {
  PlusOutlined,
  DeleteOutlined,
  EditOutlined,
  EyeOutlined,
  SafetyCertificateOutlined,
  CrownOutlined,
  LockOutlined,
} from '@ant-design/icons';
import { projectRoleApi } from '../../api';
import CreateRoleModal from './CreateRoleModal';
import UpdateRoleModal from './UpdateRoleModal';
import RoleDetailDrawer from './RoleDetailDrawer';
import { PROJECT_STATUS, SYSTEM_ROLES } from '../../constants';

const { Title, Text } = Typography;

/**
 * RoleListTab Component - Tab quản lý vai trò RBAC nội bộ dự án
 * Project RBAC roles management tab
 *
 * Maps to các API trong ProjectController.java:
 * - GET    /api/v1/projects/{projectId}/roles            → getProjectRoles()
 * - GET    /api/v1/projects/{projectId}/roles/{roleId}   → getProjectRole()
 * - POST   /api/v1/projects/{projectId}/roles            → createProjectRole()
 * - PUT    /api/v1/projects/{projectId}/roles/{roleId}   → updateProjectRole()
 * - DELETE /api/v1/projects/{projectId}/roles/{roleId}   → deleteProjectRole()
 *
 * RBAC Permissions (Backend - CustomPermissionEvaluator):
 * - projects:role:read    → Xem danh sách vai trò
 * - projects:role:detail  → Xem chi tiết vai trò
 * - projects:role:create  → Tạo vai trò mới
 * - projects:role:update  → Cập nhật vai trò
 * - projects:role:delete  → Xóa vai trò
 *
 * Business Rules (RÀ SOÁT từ ProjectService.java):
 * - Vai trò mặc định "Trưởng dự án" và "Thành viên" KHÔNG được sửa/xóa
 *   (Backend throw ACCESS_DENIED cho cả update và delete)
 * - Dự án phải ACTIVE để thao tác ghi (tạo/sửa/xóa)
 * - Vai trò đang có thành viên gán KHÔNG được xóa
 * - ProjectRoleResponse KHÔNG có field membersCount (mapper chỉ map id, name, description, permissions, projectId)
 *
 * @param {Object} props
 * @param {number} props.projectId - ID dự án
 * @param {Object} props.project - Dữ liệu dự án hiện tại (ProjectResponse)
 * @param {Function} props.onDataChanged - Callback khi dữ liệu thay đổi
 */
const RoleListTab = ({ projectId, project, onDataChanged }) => {
  // ============================================================
  // STATE MANAGEMENT
  // ============================================================

  /** Danh sách vai trò từ API - Roles list from API */
  const [roles, setRoles] = useState([]);

  /** Trạng thái loading bảng - Table loading state */
  const [loading, setLoading] = useState(false);

  /** Trạng thái modal tạo vai trò - Create role modal visibility */
  const [createModalVisible, setCreateModalVisible] = useState(false);

  /** Trạng thái modal cập nhật vai trò - Update role modal visibility */
  const [updateModalVisible, setUpdateModalVisible] = useState(false);

  /** Vai trò đang được chọn để cập nhật - Selected role for update */
  const [selectedRoleForUpdate, setSelectedRoleForUpdate] = useState(null);

  /** Trạng thái drawer chi tiết vai trò - Role detail drawer visibility */
  const [detailDrawerVisible, setDetailDrawerVisible] = useState(false);

  /** ID vai trò đang xem chi tiết - Selected role ID for detail view */
  const [selectedRoleId, setSelectedRoleId] = useState(null);

  // ============================================================
  // DATA LOADING
  // ============================================================

  /**
   * Load danh sách vai trò từ API
   * Fetch roles list from API
   *
   * API: GET /api/v1/projects/{projectId}/roles
   * Backend: ProjectService.getProjectRoles() trả về List<ProjectRoleResponse>
   * RBAC: projects:role:read
   */
  const loadRoles = useCallback(async () => {
    if (!projectId) return;

    setLoading(true);
    try {
      const response = await projectRoleApi.getRoles(projectId);
      // API trả về List<ProjectRoleResponse> (không phân trang)
      // API returns List<ProjectRoleResponse> (not paginated)
      setRoles(response.data || []);
    } catch (error) {
      console.error('Load project roles error:', error);
      message.error('Không thể tải danh sách vai trò.');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  /**
   * Load roles khi component mount hoặc projectId thay đổi
   * Load roles on mount or when projectId changes
   */
  useEffect(() => {
    loadRoles();
  }, [loadRoles]);

  // ============================================================
  // COMPUTED VALUES
  // ============================================================

  /**
   * Kiểm tra dự án có đang ACTIVE không (để enable/disable actions ghi)
   * Check if project is ACTIVE (for enabling/disabling write actions)
   */
  const isProjectActive = project?.status === PROJECT_STATUS.ACTIVE;

  /**
   * Kiểm tra vai trò có phải vai trò mặc định (hệ thống tạo) không
   * Check if a role is a system default role (cannot be deleted/renamed)
   *
   * Vai trò mặc định: "Trưởng dự án" và "Thành viên"
   * Default roles: "Trưởng dự án" (Leader) and "Thành viên" (Member)
   *
   * GHI CHÚ (RÀ SOÁT): Backend CHẶN hoàn toàn update vai trò hệ thống:
   *   if (ROLE_LEADER.equals(...) || ROLE_MEMBER.equals(...)) throw ACCESS_DENIED
   * Vì vậy FE phải ẩn nút Edit cho vai trò mặc định (không chỉ ẩn xóa)
   *
   * NOTE (REVIEW): Backend FULLY BLOCKS update of system roles.
   * So FE must hide Edit button for default roles (not just delete).
   *
   * @param {string} roleName - Tên vai trò
   * @returns {boolean}
   */
  const isDefaultRole = (roleName) => {
    return (
      roleName === SYSTEM_ROLES.LEADER || roleName === SYSTEM_ROLES.MEMBER
    );
  };

  // ============================================================
  // EVENT HANDLERS
  // ============================================================

  /**
   * Xử lý xóa vai trò
   * Handle delete role
   *
   * API: DELETE /api/v1/projects/{projectId}/roles/{roleId}
   * Backend (ProjectService.deleteProjectRole):
   * - Không cho xóa vai trò mặc định (ROLE_LEADER, ROLE_MEMBER)
   * - Không cho xóa vai trò đang có thành viên gán
   * - Dự án phải ACTIVE
   * RBAC: projects:role:delete
   *
   * @param {number} roleId - ID vai trò cần xóa
   */
  const handleDeleteRole = async (roleId) => {
    try {
      await projectRoleApi.deleteRole(projectId, roleId);
      message.success('Xóa vai trò thành công!');
      loadRoles();
      onDataChanged?.();
    } catch (error) {
      console.error('Delete role error:', error);
      const errorMsg =
        error.response?.data?.message || 'Không thể xóa vai trò.';
      message.error(errorMsg);
    }
  };

  /**
   * Mở modal cập nhật vai trò
   * Open update role modal
   *
   * @param {Object} role - ProjectRoleResponse data
   */
  const handleOpenUpdateModal = (role) => {
    setSelectedRoleForUpdate(role);
    setUpdateModalVisible(true);
  };

  /**
   * Mở drawer xem chi tiết vai trò
   * Open role detail drawer
   *
   * @param {number} roleId - ID vai trò
   */
  const handleViewRoleDetail = (roleId) => {
    setSelectedRoleId(roleId);
    setDetailDrawerVisible(true);
  };

  /**
   * Callback sau khi tạo vai trò thành công
   * Callback after create role success
   */
  const handleCreateSuccess = () => {
    setCreateModalVisible(false);
    loadRoles();
    onDataChanged?.();
  };

  /**
   * Callback sau khi cập nhật vai trò thành công
   * Callback after update role success
   */
  const handleUpdateSuccess = () => {
    setUpdateModalVisible(false);
    setSelectedRoleForUpdate(null);
    loadRoles();
    onDataChanged?.();
  };

  // ============================================================
  // TABLE COLUMNS DEFINITION
  // ============================================================

  /**
   * Định nghĩa cột bảng vai trò
   * Define role table columns
   *
   * ProjectRoleResponse fields (từ ProjectRoleMapper.java):
   * - id: Long
   * - projectId: Long (mapped from project.id)
   * - name: String (tên vai trò)
   * - description: String (mô tả)
   * - permissions: List<PermissionResponse> (danh sách quyền, sử dụng PermissionMapper)
   *
   * LƯU Ý: KHÔNG có field membersCount trong response
   * NOTE: NO membersCount field in the response
   */
  const columns = [
    {
      title: '#',
      key: 'index',
      width: 50,
      align: 'center',
      render: (_text, _record, index) => index + 1,
    },
    {
      title: 'Tên vai trò / Role Name',
      dataIndex: 'name',
      key: 'name',
      width: 220,
      sorter: (a, b) => (a.name || '').localeCompare(b.name || ''),
      render: (name, record) => {
        /**
         * Hiển thị icon đặc biệt cho vai trò mặc định
         * Show special icon for default roles
         */
        const isDefault = isDefaultRole(name);
        return (
          <Space>
            {name === SYSTEM_ROLES.LEADER ? (
              <CrownOutlined style={{ color: '#faad14', fontSize: 16 }} />
            ) : isDefault ? (
              <LockOutlined style={{ color: '#8c8c8c', fontSize: 14 }} />
            ) : (
              <SafetyCertificateOutlined style={{ color: '#722ed1', fontSize: 14 }} />
            )}
            <Button
              type="link"
              style={{ padding: 0, fontWeight: isDefault ? 'bold' : 'normal' }}
              onClick={() => handleViewRoleDetail(record.id)}
            >
              {name}
            </Button>
            {isDefault && (
              <Tag color="default" style={{ fontSize: 10 }}>
                Hệ thống
              </Tag>
            )}
          </Space>
        );
      },
    },
    {
      title: 'Mô tả / Description',
      dataIndex: 'description',
      key: 'description',
      width: 280,
      ellipsis: true,
      render: (desc) => (
        <Text type={desc ? 'default' : 'secondary'}>
          {desc || 'Không có mô tả'}
        </Text>
      ),
    },
    {
      title: 'Số quyền / Permissions',
      dataIndex: 'permissions',
      key: 'permissionsCount',
      width: 140,
      align: 'center',
      sorter: (a, b) =>
        (a.permissions?.length || 0) - (b.permissions?.length || 0),
      render: (permissions) => (
        <Badge
          count={permissions?.length || 0}
          showZero
          style={{
            backgroundColor: (permissions?.length || 0) > 0 ? '#52c41a' : '#d9d9d9',
          }}
        />
      ),
    },
    {
      title: 'Thao tác / Actions',
      key: 'actions',
      width: 160,
      align: 'center',
      render: (_text, record) => {
        /**
         * Logic hiển thị nút thao tác (ĐÃ SỬA SAU RÀ SOÁT):
         *
         * - Xem chi tiết: luôn hiển thị
         * - Sửa: chỉ khi ACTIVE VÀ KHÔNG phải vai trò hệ thống
         *   (Backend CHẶN hoàn toàn update vai trò "Trưởng dự án" và "Thành viên",
         *    kể cả sửa permissions → throw ACCESS_DENIED)
         * - Xóa: chỉ khi ACTIVE VÀ KHÔNG phải vai trò hệ thống
         *   (Backend cũng check members, nếu còn member dùng role này → reject)
         *
         * REVISED Action buttons display logic:
         * - View: always visible
         * - Edit: only when ACTIVE AND NOT system role
         *   (Backend FULLY BLOCKS update of "Trưởng dự án" and "Thành viên" roles)
         * - Delete: only when ACTIVE AND NOT system role
         */
        const isDefault = isDefaultRole(record.name);

        return (
          <Space size="small">
            {/* Xem chi tiết - View detail */}
            <Tooltip title="Xem chi tiết vai trò và quyền">
              <Button
                type="link"
                icon={<EyeOutlined />}
                onClick={() => handleViewRoleDetail(record.id)}
              />
            </Tooltip>

            {/* Sửa vai trò - Edit role */}
            {/* Ẩn hoàn toàn cho vai trò hệ thống vì Backend chặn */}
            {/* Fully hidden for system roles because Backend rejects update */}
            {isProjectActive && !isDefault && (
              <Tooltip title="Chỉnh sửa vai trò">
                <Button
                  type="link"
                  icon={<EditOutlined />}
                  onClick={() => handleOpenUpdateModal(record)}
                />
              </Tooltip>
            )}

            {/* Xóa vai trò - Delete role */}
            {/* Ẩn cho vai trò hệ thống. Backend cũng check members đang dùng */}
            {/* Hidden for system roles. Backend also checks if members use this role */}
            {isProjectActive && !isDefault && (
              <Popconfirm
                title="Xóa vai trò / Delete Role"
                description={`Bạn có chắc muốn xóa vai trò "${record.name}"? Nếu vẫn có thành viên sử dụng vai trò này, hệ thống sẽ từ chối.`}
                onConfirm={() => handleDeleteRole(record.id)}
                okText="Xóa"
                cancelText="Hủy"
                okButtonProps={{ danger: true }}
              >
                <Tooltip title="Xóa vai trò">
                  <Button type="link" danger icon={<DeleteOutlined />} />
                </Tooltip>
              </Popconfirm>
            )}
          </Space>
        );
      },
    },
  ];

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <div>
      {/* Header: Tiêu đề + Nút tạo vai trò mới */}
      {/* Header: Title + Create role button */}
      <Card style={{ marginBottom: 16 }} bodyStyle={{ padding: '12px 16px' }}>
        <Row gutter={16} align="middle" justify="space-between">
          <Col>
            <Title level={5} style={{ margin: 0 }}>
              <SafetyCertificateOutlined /> Danh sách vai trò ({roles.length})
            </Title>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Mỗi dự án có hệ thống vai trò RBAC riêng. Vai trò hệ thống (Trưởng dự án, Thành viên) không thể sửa/xóa.
            </Text>
          </Col>
          <Col>
            {/* Nút tạo vai trò mới - Create new role button */}
            {isProjectActive && (
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={() => setCreateModalVisible(true)}
              >
                Tạo vai trò mới
              </Button>
            )}
          </Col>
        </Row>
      </Card>

      {/* Bảng vai trò - Roles table */}
      <Table
        rowKey="id"
        columns={columns}
        dataSource={roles}
        loading={loading}
        pagination={{
          pageSize: 10,
          showSizeChanger: true,
          pageSizeOptions: ['10', '20', '50'],
          showTotal: (total, range) =>
            `${range[0]}-${range[1]} / ${total} vai trò`,
        }}
        bordered
        size="middle"
        locale={{
          emptyText: 'Chưa có vai trò nào trong dự án.',
        }}
      />

      {/* ============================================================ */}
      {/* MODALS & DRAWERS                                             */}
      {/* ============================================================ */}

      {/* Modal tạo vai trò mới - Create role modal */}
      <CreateRoleModal
        visible={createModalVisible}
        projectId={projectId}
        onCancel={() => setCreateModalVisible(false)}
        onSuccess={handleCreateSuccess}
      />

      {/* Modal cập nhật vai trò - Update role modal */}
      <UpdateRoleModal
        visible={updateModalVisible}
        projectId={projectId}
        role={selectedRoleForUpdate}
        onCancel={() => {
          setUpdateModalVisible(false);
          setSelectedRoleForUpdate(null);
        }}
        onSuccess={handleUpdateSuccess}
      />

      {/* Drawer chi tiết vai trò - Role detail drawer */}
      <RoleDetailDrawer
        visible={detailDrawerVisible}
        projectId={projectId}
        roleId={selectedRoleId}
        onClose={() => {
          setDetailDrawerVisible(false);
          setSelectedRoleId(null);
        }}
      />
    </div>
  );
};

export default RoleListTab;