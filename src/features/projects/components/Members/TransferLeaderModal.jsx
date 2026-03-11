import React, { useState, useMemo } from 'react';
import {
  Modal,
  Select,
  message,
  Space,
  Typography,
  Alert,
  Descriptions,
  Tag,
  Avatar,
} from 'antd';
import {
  CrownOutlined,
  SwapOutlined,
  UserOutlined,
  ExclamationCircleOutlined,
} from '@ant-design/icons';
import { projectMemberApi } from '../../api';
import { SYSTEM_ROLES } from '../../constants';

const { Option } = Select;
const { Text, Paragraph } = Typography;

/**
 * TransferLeaderModal Component - Modal chuyển quyền Trưởng dự án
 * Modal for transferring project leadership to another member
 *
 * Maps to: PUT /api/v1/projects/{projectId}/transfer-leadership
 * Backend: ProjectController.transferProjectLeadership()
 *    → ProjectService.transferProjectLeadership()
 *
 * Business Rules (từ ProjectService.transferProjectLeadership):
 * - Người được chuyển phải là thành viên active trong dự án
 * - Leader cũ sẽ bị hạ xuống vai trò "Thành viên" (ROLE_MEMBER)
 * - Dự án phải ACTIVE
 * - Body: { new_leader_user_id: Long }
 *
 * @param {Object} props
 * @param {boolean} props.visible - Trạng thái hiển thị modal
 * @param {number} props.projectId - ID dự án
 * @param {Array} props.members - Danh sách tất cả thành viên hiện tại (ProjectMemberResponse[])
 * @param {Function} props.onCancel - Callback khi đóng modal
 * @param {Function} props.onSuccess - Callback khi chuyển quyền thành công
 */
const TransferLeaderModal = ({ visible, projectId, members = [], onCancel, onSuccess }) => {
  const [loading, setLoading] = useState(false);

  /** ID user mới được chọn làm Leader - Selected new leader user ID */
  const [newLeaderUserId, setNewLeaderUserId] = useState(null);

  // ============================================================
  // COMPUTED VALUES
  // ============================================================

  /**
   * Tìm Leader hiện tại từ danh sách members
   * Find current leader from members list
   */
  const currentLeader = useMemo(
    () => members.find((m) => m.project_role_name === SYSTEM_ROLES.LEADER),
    [members]
  );

  /**
   * Danh sách thành viên có thể trở thành Leader mới
   * List of members eligible to become new leader
   *
   * Loại bỏ Leader hiện tại (vì đã là Leader rồi)
   * Exclude current leader (already leader)
   */
  const eligibleMembers = useMemo(
    () => members.filter((m) => m.project_role_name !== SYSTEM_ROLES.LEADER),
    [members]
  );

  /**
   * Thông tin member được chọn làm Leader mới (để hiển thị preview)
   * Selected new leader member info (for preview)
   */
  const selectedMember = useMemo(
    () => members.find((m) => m.user_id === newLeaderUserId),
    [members, newLeaderUserId]
  );

  // ============================================================
  // EVENT HANDLERS
  // ============================================================

  /**
   * Xử lý submit chuyển quyền Leader
   * Handle transfer leadership submission
   *
   * API: PUT /api/v1/projects/{projectId}/transfer-leadership
   * Body: { new_leader_user_id: <userId> }
   * Maps to: ProjectController.transferProjectLeadership()
   *
   * Sau khi thành công:
   * - Leader cũ → Thành viên
   * - User được chọn → Trưởng dự án
   */
  const handleSubmit = async () => {
    if (!newLeaderUserId) {
      message.warning('Vui lòng chọn thành viên sẽ trở thành Trưởng dự án mới!');
      return;
    }

    setLoading(true);
    try {
      await projectMemberApi.transferLeadership(projectId, newLeaderUserId);
      message.success(
        `Đã chuyển quyền Trưởng dự án cho "${selectedMember?.user_full_name}" thành công!`
      );
      setNewLeaderUserId(null);
      onSuccess?.();
    } catch (error) {
      console.error('Transfer leadership error:', error);
      const errorMsg =
        error.response?.data?.message || 'Không thể chuyển quyền Trưởng dự án.';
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
    setNewLeaderUserId(null);
    onCancel();
  };

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <Modal
      title={
        <Space>
          <CrownOutlined style={{ color: '#faad14' }} />
          <span>Chuyển quyền Trưởng dự án</span>
        </Space>
      }
      open={visible}
      onOk={handleSubmit}
      onCancel={handleCancel}
      confirmLoading={loading}
      okText="Xác nhận chuyển quyền"
      cancelText="Hủy"
      width={560}
      destroyOnClose
      maskClosable={false}
      okButtonProps={{
        disabled: !newLeaderUserId,
        danger: true, // Nút đỏ để nhấn mạnh tầm quan trọng - Red button to emphasize importance
      }}
    >
      {/* Cảnh báo quan trọng - Important warning */}
      <Alert
        type="warning"
        showIcon
        icon={<ExclamationCircleOutlined />}
        message="Hành động quan trọng!"
        description={
          <div>
            <div>
              • Trưởng dự án hiện tại sẽ bị <Text strong>hạ xuống vai trò "Thành viên"</Text>.
            </div>
            <div>
              • Người được chọn sẽ trở thành <Text strong>Trưởng dự án mới</Text> với toàn quyền
              quản lý.
            </div>
            <div>• Hành động này không thể hoàn tác tự động.</div>
          </div>
        }
        style={{ marginBottom: 16 }}
      />

      {/* Thông tin Leader hiện tại - Current leader info */}
      <Descriptions
        bordered
        column={1}
        size="small"
        title={
          <Space>
            <CrownOutlined style={{ color: '#faad14' }} />
            <span>Trưởng dự án hiện tại</span>
          </Space>
        }
        style={{ marginBottom: 16 }}
      >
        <Descriptions.Item label="Họ tên">
          {currentLeader?.user_full_name || 'N/A'}
        </Descriptions.Item>
        <Descriptions.Item label="Email">
          {currentLeader?.user_email || 'N/A'}
        </Descriptions.Item>
        <Descriptions.Item label="Vai trò sau chuyển">
          <Tag color="blue">{SYSTEM_ROLES.MEMBER}</Tag>
          <Text type="secondary" style={{ fontSize: 12 }}>
            (sẽ bị hạ xuống)
          </Text>
        </Descriptions.Item>
      </Descriptions>

      {/* Select chọn Leader mới - New leader selector */}
      <div style={{ marginBottom: 8 }}>
        <Text strong>
          <SwapOutlined /> Chọn Trưởng dự án mới / Select new leader:
        </Text>
      </div>
      <Select
        placeholder="Tìm và chọn thành viên..."
        value={newLeaderUserId}
        onChange={(value) => setNewLeaderUserId(value)}
        style={{ width: '100%' }}
        showSearch
        optionFilterProp="label"
        filterOption={(input, option) =>
          (option?.label ?? '').toLowerCase().includes(input.toLowerCase())
        }
        notFoundContent="Không có thành viên nào khả dụng"
      >
        {eligibleMembers.map((member) => (
          <Option
            key={member.user_id}
            value={member.user_id}
            label={`${member.user_full_name} ${member.user_email}`}
          >
            <Space>
              <Avatar size="small" icon={<UserOutlined />} />
              <div>
                <div>{member.user_full_name || 'N/A'}</div>
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {member.user_email} – {member.project_role_name}
                </Text>
              </div>
            </Space>
          </Option>
        ))}
      </Select>

      {/* Preview thông tin leader mới được chọn - Preview selected new leader */}
      {selectedMember && (
        <Descriptions
          bordered
          column={1}
          size="small"
          title={
            <Space style={{ marginTop: 16 }}>
              <CrownOutlined style={{ color: '#52c41a' }} />
              <span>Trưởng dự án mới (Preview)</span>
            </Space>
          }
          style={{ marginTop: 16 }}
        >
          <Descriptions.Item label="Họ tên">
            <Text strong>{selectedMember.user_full_name || 'N/A'}</Text>
          </Descriptions.Item>
          <Descriptions.Item label="Email">
            {selectedMember.user_email || 'N/A'}
          </Descriptions.Item>
          <Descriptions.Item label="Vai trò hiện tại">
            <Tag>{selectedMember.project_role_name}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label="Vai trò sau chuyển">
            <Tag color="red">{SYSTEM_ROLES.LEADER}</Tag>
            <Text type="success" style={{ fontSize: 12 }}>
              (sẽ được nâng lên)
            </Text>
          </Descriptions.Item>
        </Descriptions>
      )}
    </Modal>
  );
};

export default TransferLeaderModal;