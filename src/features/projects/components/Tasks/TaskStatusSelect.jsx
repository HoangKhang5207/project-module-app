import React, { useState } from 'react';
import { Select, Tag, message } from 'antd';
import { projectTaskApi } from '../../api';
import {
  TASK_STATUS,
  TASK_STATUS_LABEL,
  TASK_STATUS_COLOR,
} from '../../constants';

const { Option } = Select;

/**
 * TaskStatusSelect Component - Dropdown đổi trạng thái task inline
 * Inline dropdown for changing task status directly in the table
 *
 * Maps to: PUT /api/v1/projects/tasks/{taskId}/status
 * Backend: ProjectController.updateTaskStatus()
 *   → ProjectService.updateTaskStatus(taskId, TaskStatusUpdateRequest)
 *
 * Business Rules (từ ProjectService.updateTaskStatus):
 * - Assignee hoặc Leader (qua projects:task:update-status) mới được đổi status
 * - Dự án phải ACTIVE
 * - Cho phép chuyển giữa: TODO ↔ IN_PROGRESS ↔ IN_REVIEW ↔ COMPLETED
 *
 * Backend xử lý: @PreAuthorize("hasPermission(#taskId, 'task', 'projects:task:update-status')")
 * → CustomPermissionEvaluator sẽ check: user phải có quyền trong vai trò dự án
 *   HOẶC là assignee của task
 *
 * RBAC: Cần quyền projects:task:update-status
 *
 * @param {Object} props
 * @param {number} props.taskId - ID task
 * @param {number} props.currentStatus - Trạng thái hiện tại (statusCode: 1-4)
 * @param {Function} props.onSuccess - Callback khi đổi trạng thái thành công
 * @param {boolean} [props.disabled=false] - Disable select khi không được phép
 */
const TaskStatusSelect = ({ taskId, currentStatus, onSuccess, disabled = false }) => {
  /** Trạng thái loading khi gọi API - Loading state during API call */
  const [loading, setLoading] = useState(false);

  /**
   * Xử lý thay đổi trạng thái task
   * Handle task status change
   *
   * API: PUT /api/v1/projects/tasks/{taskId}/status?status={newStatus}
   * Backend param mapping: @RequestParam("status") Integer newStatusValue
   *   → Truyền qua query param, không phải body
   *
   * Lưu ý khác biệt: Backend nhận TaskStatusUpdateRequest qua body
   * nhưng projectTaskApi.updateTaskStatus gửi qua query param
   * → Xem lại file projectTaskApi.js đã implement đúng
   *
   * @param {number} newStatusCode - Mã trạng thái mới (1=TODO, 2=IN_PROGRESS, 3=IN_REVIEW, 4=COMPLETED)
   */
  const handleStatusChange = async (newStatusCode) => {
    // Không gọi API nếu status không thay đổi
    // Skip API call if status hasn't changed
    if (newStatusCode === currentStatus) return;

    setLoading(true);
    try {
      await projectTaskApi.updateTaskStatus(taskId, newStatusCode);
      message.success(
        `Đã chuyển trạng thái sang "${TASK_STATUS_LABEL[newStatusCode]}".`
      );
      onSuccess?.();
    } catch (error) {
      console.error('Update task status error:', error);
      const errorMsg =
        error.response?.data?.message || 'Không thể đổi trạng thái công việc.';
      message.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Select
      value={currentStatus}
      onChange={handleStatusChange}
      loading={loading}
      disabled={disabled || loading}
      style={{ width: 145 }}
      size="small"
      /**
       * dropdownMatchSelectWidth=false: dropdown rộng hơn select
       * cho phép hiển thị text dài hơn
       */
      dropdownMatchSelectWidth={false}
    >
      {/* Render tất cả 4 trạng thái task - Render all 4 task statuses */}
      {Object.entries(TASK_STATUS).map(([key, value]) => (
        <Option key={key} value={value}>
          <Tag
            color={TASK_STATUS_COLOR[value]}
            style={{ margin: 0 }}
          >
            {TASK_STATUS_LABEL[value]}
          </Tag>
        </Option>
      ))}
    </Select>
  );
};

export default TaskStatusSelect;