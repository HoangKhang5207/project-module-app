import React, { useState, useEffect, useCallback } from 'react';
import {
  Modal,
  Select,
  message,
  Spin,
  Space,
  Typography,
  Alert,
  Tag,
  Empty,
  Divider,
  Segmented,
  Badge,
} from 'antd';
import {
  PaperClipOutlined,
  FileOutlined,
  SearchOutlined,
  FolderOutlined,
  GlobalOutlined,
  FileTextOutlined,
} from '@ant-design/icons';
import { projectApi, projectInteractionApi } from '../../api';
import axiosInstance from '../../api/axiosInstance';

const { Option, OptGroup } = Select;
const { Text } = Typography;

/**
 * AttachDocumentModal Component - Modal đính kèm tài liệu vào task
 * Modal for attaching an existing document to a task
 *
 * Maps to: POST /api/v1/projects/tasks/{taskId}/documents/{documentId}
 * Backend: ProjectInteractionController.attachDocumentToTask()
 *   → ProjectInteractionService.attachDocumentToTask()
 *
 * === BACKEND BUSINESS RULES ===
 *
 * ProjectInteractionService.attachDocumentToTask() cho phép:
 * 1. Tài liệu cùng dự án: document.project_id == task.project.id
 * 2. Tài liệu chung: document.project_id == NULL
 * 3. KHÔNG cho phép: document.project_id != NULL && != task.project.id
 *
 * ProjectInteractionService.attachDocumentToTask() allows:
 * 1. Same project doc: document.project_id == task.project.id
 * 2. General doc: document.project_id == NULL
 * 3. NOT allowed: document.project_id != NULL && != task.project.id
 *
 * === API MAPPING ===
 *
 * Load tài liệu dự án (Project documents):
 *   GET /api/v1/projects/{projectId}/documents?page=0&size=200&sort=createdAt,desc
 *   → ProjectController.getProjectDocuments()
 *   → ProjectService.getProjectDocuments(projectId, ...)
 *   → Specification: document.project_id = projectId
 *   → Response: Page<DocumentResponse> (chỉ tài liệu thuộc dự án)
 *
 * Load tài liệu chung (General documents - project_id = NULL):
 *   GET /api/v1/documents/filter?page=0&size=100&sort=createdAt,desc
 *   → DocumentController.filterDocuments()
 *   → DocumentService.filterDocuments(filterDto, pageable)
 *   → Specification: DocumentSpecification.hasAccess(currentUser) → lọc theo org/dept
 *   → Response: Page<DocumentResponse> (tất cả tài liệu user có quyền truy cập)
 *   → FE filter client-side: doc.project_id == null (tài liệu chung)
 *
 * Đính kèm (Attach):
 *   POST /api/v1/projects/tasks/{taskId}/documents/{documentId}
 *   → ProjectInteractionController.attachDocumentToTask()
 *   → ProjectInteractionService.attachDocumentToTask(taskId, documentId)
 *
 * === UI DESIGN ===
 *
 * Segmented control để chuyển source:
 * [📁 Tài liệu dự án (5)] | [🌐 Tài liệu chung (12)]
 *
 * Select dropdown hiển thị tài liệu tương ứng với source đang chọn.
 * Mỗi option hiển thị: icon + title + (type badge) + original_filename + ID
 *
 * @param {Object} props
 * @param {boolean} props.visible - Trạng thái hiển thị modal
 * @param {number} props.taskId - ID task cần đính kèm tài liệu
 * @param {number} props.projectId - ID dự án (để load tài liệu thuộc dự án)
 * @param {Function} props.onCancel - Callback khi đóng modal
 * @param {Function} props.onSuccess - Callback khi đính kèm thành công
 */
const AttachDocumentModal = ({ visible, taskId, projectId, onCancel, onSuccess }) => {
  // ============================================================
  // STATE MANAGEMENT
  // ============================================================

  /** Đang gửi request đính kèm - Submitting attach request */
  const [loading, setLoading] = useState(false);

  /** ID tài liệu được chọn - Selected document ID */
  const [selectedDocumentId, setSelectedDocumentId] = useState(null);

  /** Nguồn dữ liệu đang chọn: 'project' hoặc 'general' */
  /** Active data source: 'project' or 'general' */
  const [activeSource, setActiveSource] = useState('project');

  /** Danh sách tài liệu thuộc dự án - Project documents list */
  const [projectDocuments, setProjectDocuments] = useState([]);

  /** Đang load tài liệu dự án - Loading project documents */
  const [loadingProjectDocs, setLoadingProjectDocs] = useState(false);

  /** Danh sách tài liệu chung (project_id = NULL) - General documents list */
  const [generalDocuments, setGeneralDocuments] = useState([]);

  /** Đang load tài liệu chung - Loading general documents */
  const [loadingGeneralDocs, setLoadingGeneralDocs] = useState(false);

  // ============================================================
  // DATA LOADING
  // ============================================================

  /**
   * Load tài liệu thuộc dự án khi mở modal
   * Fetch project-specific documents when modal opens
   *
   * API: GET /api/v1/projects/{projectId}/documents?page=0&size=200&sort=createdAt,desc
   * Backend: ProjectController.getProjectDocuments()
   *   → ProjectService.getProjectDocuments(projectId, status=null, keyword=null, pageable)
   *   → Specification: document.project_id = projectId
   *
   * Trả về tất cả tài liệu thuộc dự án (không phân biệt status)
   * Returns all documents belonging to the project (regardless of status)
   */
  const loadProjectDocuments = useCallback(async () => {
    if (!projectId) return;

    setLoadingProjectDocs(true);
    try {
      const response = await projectApi.getProjectDocuments(projectId, {
        page: 0,
        size: 200, // Load đủ nhiều để user dễ chọn / Load enough for easy selection
        sort: 'createdAt,desc',
      });

      const docData = response.data;
      if (docData?.content) {
        setProjectDocuments(docData.content);
      } else if (Array.isArray(docData)) {
        setProjectDocuments(docData);
      } else {
        setProjectDocuments([]);
      }
    } catch (error) {
      console.error('Load project documents error:', error);
      setProjectDocuments([]);
    } finally {
      setLoadingProjectDocs(false);
    }
  }, [projectId]);

  /**
   * Load tài liệu chung (không thuộc dự án nào) khi user chuyển sang tab "Tài liệu chung"
   * Fetch general documents (not belonging to any project) when user switches to "General" tab
   *
   * API: GET /api/v1/documents/filter?page=0&size=100&sort=createdAt,desc
   * Backend: DocumentController.filterDocuments()
   *   → DocumentService.filterDocuments(filterDto, pageable)
   *   → Specification: DocumentSpecification.hasAccess(currentUser)
   *     → Lọc theo organization/department/access_type của user
   *
   * Response trả về TẤT CẢ tài liệu user có quyền (cả có project_id và không).
   * FE sẽ filter client-side: chỉ giữ tài liệu có project_id == null.
   *
   * Tại sao dùng /api/v1/documents/filter thay vì tạo API mới?
   * - API đã có sẵn trong DocumentController, hoạt động tốt
   * - Có sẵn Specification hasAccess() kiểm tra quyền truy cập
   * - Không cần sửa Backend (tránh side effects)
   * - DocumentResponse có field project_id để FE filter
   *
   */
  const loadGeneralDocuments = useCallback(async () => {
    setLoadingGeneralDocs(true);
    try {
      /**
       * Gọi GET /api/v1/documents/filter
       * Không truyền title/type/createdBy → lấy tất cả tài liệu user có quyền
       *
       * DocumentFilterRequest fields (tất cả optional):
       * - title: String (tìm kiếm theo tiêu đề)
       * - type: String (lọc theo loại file)
       * - created_by: String (lọc theo người tạo)
       * - created_from_date: LocalDateTime
       * - created_to_date: LocalDateTime
       */
      const response = await axiosInstance.get('/api/v1/documents/filter', {
        params: {
          page: 0,
          size: 100,
          sort: 'createdAt,desc',
        },
      });

      const docData = response.data;
      let allDocs = [];

      if (docData?.content) {
        allDocs = docData.content;
      } else if (Array.isArray(docData)) {
        allDocs = docData;
      }

      /**
       * Filter client-side: chỉ giữ tài liệu có project_id == null (tài liệu chung)
       *
       * DocumentResponse.project_id (from DocumentMapper.toDocumentResponse):
       * - null → tài liệu chung (không thuộc dự án nào)
       * - Long → tài liệu thuộc dự án cụ thể
       *
       * Lưu ý: Backend trả field là "project_id" (snake_case via @JsonProperty)
       */
      const generalDocs = allDocs.filter((doc) => {
        // project_id có thể là null, undefined, hoặc 0 (tùy serialization)
        return !doc.project_id && doc.project_id !== 0;
      });

      setGeneralDocuments(generalDocs);
    } catch (error) {
      console.error('Load general documents error:', error);
      setGeneralDocuments([]);
    } finally {
      setLoadingGeneralDocs(false);
    }
  }, []);

  /**
   * Load dữ liệu khi modal mở
   *
   * - Luôn load tài liệu dự án (mặc định hiển thị tab này)
   * - Load tài liệu chung khi user chuyển sang tab "Tài liệu chung"
   *   (lazy load để tối ưu performance)
   */
  useEffect(() => {
    if (visible && projectId) {
      loadProjectDocuments();
      // Reset state khi mở modal
      setSelectedDocumentId(null);
      setActiveSource('project');
      setGeneralDocuments([]); // Clear general docs, sẽ lazy load
    }
  }, [visible, projectId, loadProjectDocuments]);

  /**
   * Lazy load tài liệu chung khi user chuyển sang tab "general"
   *
   * Chỉ load lần đầu khi chuyển sang tab (generalDocuments.length === 0)
   */
  useEffect(() => {
    if (visible && activeSource === 'general' && generalDocuments.length === 0) {
      loadGeneralDocuments();
    }
  }, [visible, activeSource, generalDocuments.length, loadGeneralDocuments]);

  // ============================================================
  // COMPUTED VALUES
  // ============================================================

  /**
   * Danh sách tài liệu hiển thị dựa trên source đang chọn
   * Documents list to display based on active source
   */
  const displayDocuments =
    activeSource === 'project' ? projectDocuments : generalDocuments;

  /**
   * Loading state dựa trên source đang chọn
   * Loading state based on active source
   */
  const isLoadingDocs =
    activeSource === 'project' ? loadingProjectDocs : loadingGeneralDocs;

  // ============================================================
  // EVENT HANDLERS
  // ============================================================

  /**
   * Xử lý chuyển đổi nguồn tài liệu (project ↔ general)
   * Handle switching document source (project ↔ general)
   *
   * Khi chuyển source, reset selectedDocumentId vì document thuộc source khác
   * When switching source, reset selectedDocumentId since doc belongs to other source
   */
  const handleSourceChange = (newSource) => {
    setActiveSource(newSource);
    setSelectedDocumentId(null); // Reset selection khi đổi source
  };

  /**
   * Xử lý đính kèm tài liệu vào task
   * Handle attaching selected document to task
   *
   * API: POST /api/v1/projects/tasks/{taskId}/documents/{documentId}
   * Backend: ProjectInteractionService.attachDocumentToTask(taskId, documentId)
   *
   * Backend validation:
   * 1. Task phải tồn tại
   * 2. Document phải tồn tại
   * 3. document.project == null (tài liệu chung) → OK
   *    document.project.id == task.project.id (cùng dự án) → OK
   *    document.project.id != task.project.id → REJECT
   * 4. Không trùng lặp (task.attachments không chứa document này)
   * 5. Dự án phải ACTIVE (checked bởi CustomPermissionEvaluator)
   *
   * Lưu ý: API không cần body, chỉ cần path params
   * Note: API requires no body, only path params
   */
  const handleSubmit = async () => {
    if (!selectedDocumentId) {
      message.warning('Vui lòng chọn tài liệu cần đính kèm!');
      return;
    }

    setLoading(true);
    try {
      await projectInteractionApi.attachDocument(taskId, selectedDocumentId);
      message.success('Đã đính kèm tài liệu vào công việc thành công!');
      setSelectedDocumentId(null);
      onSuccess?.();
    } catch (error) {
      console.error('Attach document error:', error);
      const errorMsg =
        error.response?.data?.message || 'Không thể đính kèm tài liệu.';
      message.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Xử lý đóng modal - Reset tất cả state
   * Handle modal close - Reset all state
   */
  const handleCancel = () => {
    setSelectedDocumentId(null);
    setActiveSource('project');
    onCancel();
  };

  // ============================================================
  // HELPER: File icon theo loại
  // ============================================================

  /**
   * Lấy màu cho Tag loại file - Get color for file type tag
   * @param {string} type - File extension (pdf, docx, xlsx, ...)
   * @returns {string} Ant Design Tag color
   */
  const getFileTypeColor = (type) => {
    if (!type) return 'default';
    const t = type.toLowerCase();
    if (t === 'pdf') return 'red';
    if (t === 'doc' || t === 'docx') return 'blue';
    if (t === 'xls' || t === 'xlsx') return 'green';
    if (['png', 'jpg', 'jpeg', 'gif'].includes(t)) return 'purple';
    if (t === 'pptx' || t === 'ppt') return 'orange';
    return 'default';
  };

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <Modal
      title={
        <Space>
          <PaperClipOutlined />
          <span>Đính kèm tài liệu vào công việc</span>
        </Space>
      }
      open={visible}
      onOk={handleSubmit}
      onCancel={handleCancel}
      confirmLoading={loading}
      okText="Đính kèm"
      cancelText="Hủy"
      width={600}
      destroyOnClose
      maskClosable={false}
      okButtonProps={{ disabled: !selectedDocumentId }}
    >
      {/* ============================================================ */}
      {/* Thông báo hướng dẫn - Instruction alert                     */}
      {/* ============================================================ */}
      <Alert
        type="info"
        showIcon
        message="Hướng dẫn đính kèm tài liệu"
        description={
          <div>
            <div>
              • Chọn <Text strong>tài liệu dự án</Text> (thuộc dự án hiện tại)
              hoặc <Text strong>tài liệu chung</Text> (không thuộc dự án nào).
            </div>
            <div>
              • Mỗi tài liệu chỉ được đính kèm{' '}
              <Text strong>một lần</Text> vào cùng một công việc.
            </div>
            <div>
              • Thao tác đính kèm chỉ tạo liên kết,{' '}
              <Text strong>không sao chép</Text> tài liệu.
            </div>
          </div>
        }
        style={{ marginBottom: 16 }}
      />

      {/* ============================================================ */}
      {/* Segmented control: Chọn nguồn tài liệu                     */}
      {/* Segmented control: Choose document source                    */}
      {/* ============================================================ */}
      <div style={{ marginBottom: 16 }}>
        <Text strong style={{ display: 'block', marginBottom: 8 }}>
          Nguồn tài liệu / Document Source:
        </Text>
        <Segmented
          value={activeSource}
          onChange={handleSourceChange}
          block
          options={[
            {
              label: (
                <Space>
                  <FolderOutlined />
                  <span>Tài liệu dự án</span>
                  <Badge
                    count={projectDocuments.length}
                    showZero
                    style={{
                      backgroundColor:
                        activeSource === 'project' ? '#1890ff' : '#d9d9d9',
                    }}
                  />
                </Space>
              ),
              value: 'project',
            },
            {
              label: (
                <Space>
                  <GlobalOutlined />
                  <span>Tài liệu chung</span>
                  <Badge
                    count={generalDocuments.length}
                    showZero
                    style={{
                      backgroundColor:
                        activeSource === 'general' ? '#52c41a' : '#d9d9d9',
                    }}
                  />
                </Space>
              ),
              value: 'general',
            },
          ]}
        />
      </div>

      {/* ============================================================ */}
      {/* Mô tả nguồn hiện tại - Current source description           */}
      {/* ============================================================ */}
      <div
        style={{
          padding: '6px 12px',
          backgroundColor: activeSource === 'project' ? '#e6f7ff' : '#f6ffed',
          border: `1px solid ${activeSource === 'project' ? '#91d5ff' : '#b7eb8f'}`,
          borderRadius: 6,
          marginBottom: 12,
        }}
      >
        <Text type="secondary" style={{ fontSize: 12 }}>
          {activeSource === 'project' ? (
            <>
              <FolderOutlined /> Hiển thị tài liệu đã upload vào dự án hiện tại
              (project_id = {projectId}).
              <br />
              API: <Text code style={{ fontSize: 11 }}>GET /api/v1/projects/{projectId}/documents</Text>
            </>
          ) : (
            <>
              <GlobalOutlined /> Hiển thị tài liệu chung trong tổ chức
              (không thuộc dự án nào, project_id = NULL).
              <br />
              API: <Text code style={{ fontSize: 11 }}>GET /api/v1/documents/filter</Text> → client filter project_id = null
            </>
          )}
        </Text>
      </div>

      {/* ============================================================ */}
      {/* Dropdown chọn tài liệu - Document selection dropdown         */}
      {/* ============================================================ */}
      <div style={{ marginBottom: 8 }}>
        <Text strong>Chọn tài liệu / Select Document:</Text>
      </div>

      <Spin spinning={isLoadingDocs}>
        {displayDocuments.length > 0 ? (
          <Select
            placeholder={
              activeSource === 'project'
                ? 'Tìm và chọn tài liệu dự án...'
                : 'Tìm và chọn tài liệu chung...'
            }
            value={selectedDocumentId}
            onChange={setSelectedDocumentId}
            style={{ width: '100%' }}
            showSearch
            optionFilterProp="label"
            filterOption={(input, option) =>
              (option?.label ?? '')
                .toLowerCase()
                .includes(input.toLowerCase())
            }
            suffixIcon={<SearchOutlined />}
            allowClear
            size="large"
            notFoundContent={
              isLoadingDocs ? (
                <Spin size="small" />
              ) : (
                'Không tìm thấy tài liệu phù hợp'
              )
            }
          >
            {displayDocuments.map((doc) => (
              <Option
                key={doc.id}
                value={doc.id}
                label={`${doc.title || doc.original_filename || 'Tài liệu'} ${doc.id}`}
              >
                <Space align="start" style={{ width: '100%' }}>
                  <FileTextOutlined
                    style={{
                      color:
                        activeSource === 'project' ? '#1890ff' : '#52c41a',
                      fontSize: 16,
                      marginTop: 2,
                    }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {/* Tên tài liệu - Document title */}
                    <div
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      <Text style={{ fontSize: 13 }}>
                        {doc.title ||
                          doc.original_filename ||
                          `Tài liệu #${doc.id}`}
                      </Text>
                    </div>
                    {/* Metadata: ID + type + filename */}
                    <div>
                      <Text
                        type="secondary"
                        style={{ fontSize: 11 }}
                      >
                        ID: {doc.id}
                      </Text>
                      {doc.type && (
                        <Tag
                          color={getFileTypeColor(doc.type)}
                          style={{
                            fontSize: 10,
                            lineHeight: '16px',
                            marginLeft: 6,
                            padding: '0 4px',
                          }}
                        >
                          {doc.type.toUpperCase()}
                        </Tag>
                      )}
                      {doc.storage_unit && (
                        <Text
                          type="secondary"
                          style={{ fontSize: 11, marginLeft: 4 }}
                        >
                          • {doc.storage_unit}
                        </Text>
                      )}
                    </div>
                    {/* File gốc - Original filename */}
                    {doc.original_filename && doc.title && (
                      <div>
                        <Text
                          type="secondary"
                          style={{ fontSize: 10 }}
                        >
                          📄 {doc.original_filename}
                        </Text>
                      </div>
                    )}
                  </div>
                </Space>
              </Option>
            ))}
          </Select>
        ) : (
          <Empty
            description={
              isLoadingDocs ? (
                'Đang tải danh sách tài liệu...'
              ) : activeSource === 'project' ? (
                'Dự án chưa có tài liệu. Hãy upload tài liệu vào dự án (tab "Tài liệu") trước khi đính kèm.'
              ) : (
                'Không tìm thấy tài liệu chung nào trong tổ chức. Tài liệu chung là tài liệu không thuộc dự án cụ thể nào.'
              )
            }
            image={Empty.PRESENTED_IMAGE_SIMPLE}
          />
        )}
      </Spin>

      {/* ============================================================ */}
      {/* Thông tin tài liệu đã chọn - Selected document info          */}
      {/* ============================================================ */}
      {selectedDocumentId && (
        <div
          style={{
            marginTop: 12,
            padding: '8px 12px',
            backgroundColor: '#f0f5ff',
            border: '1px solid #adc6ff',
            borderRadius: 6,
          }}
        >
          <Space>
            <PaperClipOutlined style={{ color: '#1890ff' }} />
            <Text strong style={{ fontSize: 13 }}>
              Đã chọn:
            </Text>
            <Tag
              color={activeSource === 'project' ? 'blue' : 'green'}
              icon={
                activeSource === 'project' ? (
                  <FolderOutlined />
                ) : (
                  <GlobalOutlined />
                )
              }
            >
              {activeSource === 'project'
                ? 'Tài liệu dự án'
                : 'Tài liệu chung'}
            </Tag>
            <Text code>#{selectedDocumentId}</Text>
            {/* Tìm tên tài liệu đã chọn để hiển thị */}
            {/* Find selected document title to display */}
            {(() => {
              const found = displayDocuments.find(
                (d) => d.id === selectedDocumentId
              );
              return found ? (
                <Text type="secondary" style={{ fontSize: 12 }}>
                  — {found.title || found.original_filename}
                </Text>
              ) : null;
            })()}
          </Space>
        </div>
      )}
    </Modal>
  );
};

export default AttachDocumentModal;