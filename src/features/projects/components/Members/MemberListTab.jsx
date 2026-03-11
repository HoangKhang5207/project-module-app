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
  Input,
} from 'antd';
import {
  PlusOutlined,
  DeleteOutlined,
  SwapOutlined,
  CrownOutlined,
  UserOutlined,
  SearchOutlined,
  EditOutlined,
} from '@ant-design/icons';
import { projectMemberApi } from '../../api';
import AddMemberModal from './AddMemberModal';
import ChangeMemberRoleModal from './ChangeMemberRoleModal';
import TransferLeaderModal from './TransferLeaderModal';
import MemberDetailDrawer from './MemberDetailDrawer';
import { PROJECT_STATUS, SYSTEM_ROLES } from '../../constants';

const { Title, Text } = Typography;

/**
 * MemberListTab Component - Tab quản lý thành viên dự án
 * Project members management tab
 *
 * Maps to các API trong ProjectController.java:
 * - GET    /api/v1/projects/{projectId}/members              → getProjectMembers()
 * - GET    /api/v1/projects/{projectId}/members/{memberId}    → getProjectMember()
 * - POST   /api/v1/projects/{projectId}/members              → addMember()
 * - DELETE /api/v1/projects/{projectId}/members/{userId}     → removeMember()
 * - PUT    /api/v1/projects/{projectId}/members/{userId}/role/{newRoleId} → changeMemberRole()
 * - PUT    /api/v1/projects/{projectId}/transfer-leadership  → transferProjectLeadership()
 *
 * RBAC Permissions (kiểm tra bởi Backend - CustomPermissionEvaluator):
 * - projects:member:read    → Xem danh sách
 * - projects:member:detail  → Xem chi tiết
 * - projects:member:add     → Thêm thành viên
 * - projects:member:remove  → Xóa thành viên
 * - projects:member:update-role → Đổi vai trò
 *
 * @param {Object} props
 * @param {Object} props.project - Dữ liệu dự án hiện tại (ProjectResponse)
 * @param {Function} props.onProjectChanged - Callback khi dữ liệu dự án thay đổi (reload ở ProjectDetailPage)
 */
const MemberListTab = ({ project, onProjectChanged }) => {
  // ============================================================
  // STATE MANAGEMENT
  // ============================================================

  /** Danh sách thành viên từ API - Members list from API */
  const [members, setMembers] = useState([]);

  /** Trạng thái loading bảng - Table loading state */
  const [loading, setLoading] = useState(false);

  /** Từ khóa tìm kiếm cục bộ (filter client-side) - Local search keyword */
  const [searchText, setSearchText] = useState('');

  /** Trạng thái modal thêm thành viên - Add member modal visibility */
  const [addModalVisible, setAddModalVisible] = useState(false);

  /** Trạng thái modal đổi vai trò - Change role modal visibility */
  const [changeRoleModalVisible, setChangeRoleModalVisible] = useState(false);

  /** Thành viên đang được chọn để đổi vai trò - Selected member for role change */
  const [selectedMemberForRoleChange, setSelectedMemberForRoleChange] = useState(null);

  /** Trạng thái modal chuyển quyền leader - Transfer leadership modal visibility */
  const [transferLeaderVisible, setTransferLeaderVisible] = useState(false);

  /** Trạng thái drawer chi tiết thành viên - Member detail drawer visibility */
  const [detailDrawerVisible, setDetailDrawerVisible] = useState(false);

  /** ID thành viên đang xem chi tiết - Selected member ID for detail view */
  const [selectedMemberId, setSelectedMemberId] = useState(null);

  // ============================================================
  // DATA LOADING
  // ============================================================

  /**
   * Load danh sách thành viên từ API
   * Fetch members list from API
   *
   * API: GET /api/v1/projects/{projectId}/members
   * Backend: ProjectService.getProjectMembers() trả về List<ProjectMemberResponse>
   * RBAC: Cần quyền projects:member:read
   */
  const loadMembers = useCallback(async () => {
    if (!project?.id) return;

    setLoading(true);
    try {
      const response = await projectMemberApi.getMembers(project.id);
      // API trả về List<ProjectMemberResponse> (không phải Page)
      // API returns List<ProjectMemberResponse> (not paginated)
      setMembers(response.data || []);
    } catch (error) {
      console.error('Load members error:', error);
      message.error('Không thể tải danh sách thành viên.');
    } finally {
      setLoading(false);
    }
  }, [project?.id]);

  /**
   * Load members khi component mount hoặc project thay đổi
   * Load members on mount or when project changes
   */
  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  // ============================================================
  // EVENT HANDLERS
  // ============================================================

  /**
   * Xử lý xóa thành viên khỏi dự án
   * Handle removing a member from the project
   *
   * API: DELETE /api/v1/projects/{projectId}/members/{userId}
   * Backend (ProjectService.removeMemberFromProject):
   * - Không cho Leader tự xóa chính mình
   * - Không xóa Trưởng dự án cuối cùng (ROLE_LEADER)
   * - Dự án phải ACTIVE
   * RBAC: Cần quyền projects:member:remove
   *
   * @param {number} userId - ID user cần xóa
   */
  const handleRemoveMember = async (userId) => {
    try {
      await projectMemberApi.removeMember(project.id, userId);
      message.success('Đã xóa thành viên khỏi dự án.');
      // Reload danh sách thành viên và thông tin dự án
      // Reload members list and project data
      loadMembers();
      onProjectChanged?.();
    } catch (error) {
      console.error('Remove member error:', error);
      // Error message sẽ được hiển thị từ interceptor hoặc custom message
      // Error message will be shown from interceptor or custom handling
      const errorMsg = error.response?.data?.message || 'Không thể xóa thành viên.';
      message.error(errorMsg);
    }
  };

  /**
   * Mở modal đổi vai trò cho thành viên
   * Open change role modal for a specific member
   *
   * @param {Object} member - ProjectMemberResponse của thành viên cần đổi vai trò
   */
  const handleOpenChangeRoleModal = (member) => {
    setSelectedMemberForRoleChange(member);
    setChangeRoleModalVisible(true);
  };

  /**
   * Callback sau khi đổi vai trò thành công
   * Callback after role change success
   */
  const handleChangeRoleSuccess = () => {
    setChangeRoleModalVisible(false);
    setSelectedMemberForRoleChange(null);
    loadMembers();
    onProjectChanged?.();
  };

  /**
   * Callback sau khi thêm thành viên thành công
   * Callback after add member success
   */
  const handleAddMemberSuccess = () => {
    setAddModalVisible(false);
    loadMembers();
    onProjectChanged?.();
  };

  /**
   * Callback sau khi chuyển quyền leader thành công
   * Callback after transfer leadership success
   */
  const handleTransferLeaderSuccess = () => {
    setTransferLeaderVisible(false);
    loadMembers();
    onProjectChanged?.();
  };

  /**
   * Mở drawer xem chi tiết thành viên
   * Open member detail drawer
   *
   * @param {number} memberId - ID bản ghi ProjectMember (không phải userId)
   */
  const handleViewMemberDetail = (memberId) => {
    setSelectedMemberId(memberId);
    setDetailDrawerVisible(true);
  };

  // ============================================================
  // COMPUTED VALUES
  // ============================================================

  /**
   * Kiểm tra dự án có đang ACTIVE không (để enable/disable actions)
   * Check if project is currently ACTIVE (for enabling/disabling action buttons)
   *
   * Lưu ý: Đây chỉ là UX check, backend sẽ check kỹ hơn
   * Note: This is only a UX check, backend will validate thoroughly
   */
  const isProjectActive = project?.status === PROJECT_STATUS.ACTIVE;

  /**
   * Lọc danh sách thành viên theo từ khóa tìm kiếm (client-side)
   * Filter members by search keyword (client-side filtering)
   *
   * Tìm theo: tên, email, vai trò
   * Search by: name, email, role name
   */
  const filteredMembers = members.filter((member) => {
    if (!searchText.trim()) return true;
    const keyword = searchText.toLowerCase().trim();
    return (
      (member.user_full_name || '').toLowerCase().includes(keyword) ||
      (member.user_email || '').toLowerCase().includes(keyword) ||
      (member.project_role_name || '').toLowerCase().includes(keyword)
    );
  });

  // ============================================================
  // TABLE COLUMNS DEFINITION
  // ============================================================

  /**
   * Định nghĩa cột bảng thành viên
   * Define member table columns
   *
   * ProjectMemberResponse fields (từ ProjectMemberMapper.java):
   * - id: Long (ID của ProjectMemberEntity)
   * - userId: Long
   * - userEmail: String
   * - userFullName: String
   * - projectRoleId: Long
   * - projectRoleName: String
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
      title: 'Họ và tên / Full Name',
      dataIndex: 'user_full_name',
      key: 'userFullName',
      width: 200,
      sorter: (a, b) => (a.user_full_name || '').localeCompare(b.user_full_name || ''),
      render: (text, record) => (
        <Space>
          {/* Hiển thị icon vương miện cho Trưởng dự án */}
          {/* Show crown icon for project leader */}
          {record.project_role_name === SYSTEM_ROLES.LEADER ? (
            <CrownOutlined style={{ color: '#faad14', fontSize: 16 }} />
          ) : (
            <UserOutlined style={{ color: '#1890ff' }} />
          )}
          <Button
            type="link"
            style={{ padding: 0 }}
            onClick={() => handleViewMemberDetail(record.membership_id)}
          >
            {text || 'N/A'}
          </Button>
        </Space>
      ),
    },
    {
      title: 'Email',
      dataIndex: 'user_email',
      key: 'userEmail',
      width: 250,
      ellipsis: true,
      sorter: (a, b) => (a.user_email || '').localeCompare(b.user_email || ''),
      render: (email) => <Text copyable={{ text: email }}>{email}</Text>,
    },
    {
      title: 'Vai trò / Role',
      dataIndex: 'project_role_name',
      key: 'projectRoleName',
      width: 180,
      filters: [
        ...new Set(members.map((m) => m.project_role_name).filter(Boolean)),
      ].map((roleName) => ({ text: roleName, value: roleName })),
      onFilter: (value, record) => record.project_role_name === value,
      render: (roleName) => {
        // Trưởng dự án → Tag đỏ, Thành viên → Tag xanh, Custom role → Tag tím
        // Leader → red tag, Member → blue tag, Custom role → purple tag
        let color = 'purple';
        if (roleName === SYSTEM_ROLES.LEADER) color = 'red';
        else if (roleName === SYSTEM_ROLES.MEMBER) color = 'blue';
        return <Tag color={color}>{roleName || 'Chưa gán'}</Tag>;
      },
    },
    {
      title: 'Thao tác / Actions',
      key: 'actions',
      width: 220,
      align: 'center',
      render: (_text, record) => {
        /**
         * Logic hiển thị nút thao tác:
         * - Xem chi tiết: luôn hiện
         * - Đổi vai trò: chỉ hiện khi dự án ACTIVE và KHÔNG phải Leader
         *   (Đổi vai trò Leader phải dùng Transfer Leadership)
         * - Xóa: chỉ hiện khi dự án ACTIVE và KHÔNG phải Leader
         *   (Leader không tự xóa bản thân, không xóa Leader cuối cùng)
         *
         * Action button display logic:
         * - View detail: always visible
         * - Change role: only when ACTIVE and NOT leader
         * - Remove: only when ACTIVE and NOT leader
         */
        const isLeader = record.project_role_name === SYSTEM_ROLES.LEADER;

        return (
          <Space size="small">
            {/* Nút xem chi tiết - View detail button */}
            <Tooltip title="Xem chi tiết">
              <Button
                type="link"
                icon={<UserOutlined />}
                onClick={() => handleViewMemberDetail(record.membership_id)}
              />
            </Tooltip>

            {/* Nút đổi vai trò - Change role button */}
            {/* Ẩn với Leader: vì Leader chỉ đổi qua Transfer Leadership */}
            {/* Hidden for Leader: Leader role change uses Transfer Leadership instead */}
            {isProjectActive && !isLeader && (
              <Tooltip title="Đổi vai trò">
                <Button
                  type="link"
                  icon={<EditOutlined />}
                  onClick={() => handleOpenChangeRoleModal(record)}
                />
              </Tooltip>
            )}

            {/* Nút xóa thành viên - Remove member button */}
            {/* Ẩn với Leader: Backend chặn Leader tự xóa & không xóa Leader cuối cùng */}
            {/* Hidden for Leader: Backend prevents leader self-removal & last leader removal */}
            {isProjectActive && !isLeader && (
              <Popconfirm
                title="Xóa thành viên / Remove Member"
                description={`Bạn có chắc muốn xóa "${record.user_full_name}" khỏi dự án?`}
                onConfirm={() => handleRemoveMember(record.user_id)}
                okText="Xóa"
                cancelText="Hủy"
                okButtonProps={{ danger: true }}
              >
                <Tooltip title="Xóa khỏi dự án">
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
      {/* Header: Tiêu đề + Actions */}
      {/* Header: Title + Action buttons */}
      <Card
        style={{ marginBottom: 16 }}
        bodyStyle={{ padding: '12px 16px' }}
      >
        <Row gutter={16} align="middle" justify="space-between">
          <Col>
            <Space>
              <Title level={5} style={{ margin: 0 }}>
                Danh sách thành viên ({members.length})
              </Title>
            </Space>
          </Col>
          <Col>
            <Space>
              {/* Ô tìm kiếm cục bộ - Local search input */}
              <Input
                placeholder="Tìm theo tên, email, vai trò..."
                prefix={<SearchOutlined />}
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                allowClear
                style={{ width: 260 }}
              />

              {/* Nút chuyển quyền Leader - Transfer leadership button */}
              {/* Chỉ hiển thị khi dự án ACTIVE */}
              {isProjectActive && (
                <Tooltip title="Chuyển quyền Trưởng dự án cho thành viên khác">
                  <Button
                    icon={<SwapOutlined />}
                    onClick={() => setTransferLeaderVisible(true)}
                  >
                    Chuyển quyền
                  </Button>
                </Tooltip>
              )}

              {/* Nút thêm thành viên - Add member button */}
              {/* Chỉ hiển thị khi dự án ACTIVE */}
              {isProjectActive && (
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => setAddModalVisible(true)}
                >
                  Thêm thành viên
                </Button>
              )}
            </Space>
          </Col>
        </Row>
      </Card>

      {/* Bảng thành viên - Members table */}
      <Table
        rowKey="id"
        columns={columns}
        dataSource={filteredMembers}
        loading={loading}
        pagination={{
          pageSize: 10,
          showSizeChanger: true,
          pageSizeOptions: ['10', '20', '50'],
          showTotal: (total, range) =>
            `${range[0]}-${range[1]} / ${total} thành viên`,
        }}
        bordered
        size="middle"
        locale={{
          emptyText: 'Chưa có thành viên nào trong dự án.',
        }}
      />

      {/* ============================================================ */}
      {/* MODALS & DRAWERS                                             */}
      {/* ============================================================ */}

      {/* Modal thêm thành viên - Add member modal */}
      <AddMemberModal
        visible={addModalVisible}
        projectId={project?.id}
        organizationId={project?.organization_id}
        existingMembers={members}
        onCancel={() => setAddModalVisible(false)}
        onSuccess={handleAddMemberSuccess}
      />

      {/* Modal đổi vai trò - Change role modal */}
      <ChangeMemberRoleModal
        visible={changeRoleModalVisible}
        projectId={project?.id}
        member={selectedMemberForRoleChange}
        onCancel={() => {
          setChangeRoleModalVisible(false);
          setSelectedMemberForRoleChange(null);
        }}
        onSuccess={handleChangeRoleSuccess}
      />

      {/* Modal chuyển quyền leader - Transfer leadership modal */}
      <TransferLeaderModal
        visible={transferLeaderVisible}
        projectId={project?.id}
        members={members}
        onCancel={() => setTransferLeaderVisible(false)}
        onSuccess={handleTransferLeaderSuccess}
      />

      {/* Drawer chi tiết thành viên - Member detail drawer */}
      <MemberDetailDrawer
        visible={detailDrawerVisible}
        projectId={project?.id}
        memberId={selectedMemberId}
        onClose={() => {
          setDetailDrawerVisible(false);
          setSelectedMemberId(null);
        }}
      />
    </div>
  );
};

export default MemberListTab;