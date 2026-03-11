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
  Avatar,
} from 'antd';
import {
  UserOutlined,
  CrownOutlined,
  MailOutlined,
  SafetyCertificateOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import { projectMemberApi } from '../../api';
import { SYSTEM_ROLES } from '../../constants';

const { Title, Text } = Typography;

/**
 * MemberDetailDrawer Component - Drawer xem chi tiết thành viên dự án
 * Drawer for viewing detailed member information
 *
 * Maps to: GET /api/v1/projects/{projectId}/members/{memberId}
 * Backend: ProjectController.getProjectMember() → ProjectService.getProjectMember()
 *
 * RBAC: Cần quyền projects:member:detail
 *
 * Hiển thị:
 * - Thông tin cá nhân (tên, email)
 * - Vai trò trong dự án (tên vai trò + danh sách permissions)
 * - ID bản ghi ProjectMember
 *
 * @param {Object} props
 * @param {boolean} props.visible - Trạng thái hiển thị drawer
 * @param {number} props.projectId - ID dự án
 * @param {number} props.memberId - ID bản ghi ProjectMember (không phải userId)
 * @param {Function} props.onClose - Callback khi đóng drawer
 */
const MemberDetailDrawer = ({ visible, projectId, memberId, onClose }) => {
  /** Dữ liệu chi tiết thành viên - Member detail data */
  const [memberDetail, setMemberDetail] = useState(null);

  /** Trạng thái loading - Loading state */
  const [loading, setLoading] = useState(false);

  // ============================================================
  // DATA LOADING
  // ============================================================

  /**
   * Load chi tiết thành viên khi mở drawer
   * Fetch member detail when drawer opens
   *
   * API: GET /api/v1/projects/{projectId}/members/{memberId}
   * Trả về ProjectMemberResponse với:
   * - id, userId, userEmail, userFullName
   * - projectRoleId, projectRoleName
   * - (Backend có thể trả kèm permissions nếu mapper bao gồm)
   */
  useEffect(() => {
    if (visible && projectId && memberId) {
      loadMemberDetail();
    }
  }, [visible, projectId, memberId]);

  const loadMemberDetail = async () => {
    setLoading(true);
    try {
      const response = await projectMemberApi.getMemberDetail(projectId, memberId);
      setMemberDetail(response.data);
    } catch (error) {
      console.error('Load member detail error:', error);
      message.error('Không thể tải chi tiết thành viên.');
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // COMPUTED VALUES
  // ============================================================

  /**
   * Xác định xem member có phải Leader không
   * Determine if member is the project leader
   */
  const isLeader = memberDetail?.project_role_name === SYSTEM_ROLES.LEADER;

  /**
   * Lấy màu tag cho vai trò
   * Get tag color for the role
   */
  const getRoleColor = (roleName) => {
    if (roleName === SYSTEM_ROLES.LEADER) return 'red';
    if (roleName === SYSTEM_ROLES.MEMBER) return 'blue';
    return 'purple';
  };

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <Drawer
      title={
        <Space>
          {isLeader ? (
            <CrownOutlined style={{ color: '#faad14', fontSize: 18 }} />
          ) : (
            <UserOutlined style={{ color: '#1890ff', fontSize: 18 }} />
          )}
          <span>Chi tiết thành viên</span>
        </Space>
      }
      open={visible}
      onClose={() => {
        setMemberDetail(null);
        onClose();
      }}
      width={480}
      destroyOnClose
    >
      <Spin spinning={loading}>
        {memberDetail ? (
          <div>
            {/* Avatar + Tên hiển thị - Avatar + Display name */}
            <div style={{ textAlign: 'center', marginBottom: 24 }}>
              <Avatar
                size={72}
                icon={<UserOutlined />}
                style={{
                  backgroundColor: isLeader ? '#faad14' : '#1890ff',
                  marginBottom: 8,
                }}
              />
              <Title level={4} style={{ margin: 0 }}>
                {memberDetail.user_full_name || 'N/A'}
              </Title>
              <Text type="secondary">{memberDetail.user_email}</Text>
            </div>

            <Divider />

            {/* Thông tin chi tiết - Detailed information */}
            <Descriptions
              bordered
              column={1}
              size="small"
              labelStyle={{ fontWeight: 'bold', width: 150 }}
            >
              <Descriptions.Item
                label={
                  <Space>
                    <UserOutlined />
                    <span>ID Thành viên</span>
                  </Space>
                }
              >
                {memberDetail.membership_id}
              </Descriptions.Item>

              <Descriptions.Item
                label={
                  <Space>
                    <UserOutlined />
                    <span>ID User</span>
                  </Space>
                }
              >
                {memberDetail.user_id}
              </Descriptions.Item>

              <Descriptions.Item
                label={
                  <Space>
                    <UserOutlined />
                    <span>Họ và tên</span>
                  </Space>
                }
              >
                {memberDetail.user_full_name || 'N/A'}
              </Descriptions.Item>

              <Descriptions.Item
                label={
                  <Space>
                    <MailOutlined />
                    <span>Email</span>
                  </Space>
                }
              >
                <Text copyable={{ text: memberDetail.user_email }}>
                  {memberDetail.user_email}
                </Text>
              </Descriptions.Item>

              <Descriptions.Item
                label={
                  <Space>
                    <TeamOutlined />
                    <span>Vai trò dự án</span>
                  </Space>
                }
              >
                <Tag color={getRoleColor(memberDetail.project_role_name)}>
                  {isLeader && <CrownOutlined style={{ marginRight: 4 }} />}
                  {memberDetail.project_role_name || 'Chưa gán'}
                </Tag>
              </Descriptions.Item>

              <Descriptions.Item
                label={
                  <Space>
                    <SafetyCertificateOutlined />
                    <span>ID Vai trò</span>
                  </Space>
                }
              >
                {memberDetail.project_role_id || 'N/A'}
              </Descriptions.Item>
            </Descriptions>

            {/* Danh sách quyền hạn của vai trò (nếu có) */}
            {/* Role permissions list (if available in response) */}
            {memberDetail.permissions && memberDetail.permissions.length > 0 && (
              <>
                <Divider />
                <Title level={5}>
                  <SafetyCertificateOutlined /> Quyền hạn (Permissions)
                </Title>
                <List
                  size="small"
                  bordered
                  dataSource={memberDetail.permissions}
                  renderItem={(perm) => (
                    <List.Item>
                      <Tag color="green">{perm.name || perm}</Tag>
                      {perm.description && (
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          {perm.description}
                        </Text>
                      )}
                    </List.Item>
                  )}
                />
              </>
            )}
          </div>
        ) : (
          <Empty description="Không có dữ liệu" />
        )}
      </Spin>
    </Drawer>
  );
};

export default MemberDetailDrawer;