import React, { useState, useEffect, useMemo } from 'react';
import {
  Modal,
  Form,
  Input,
  Select,
  Upload,
  Button,
  message,
  Space,
  Typography,
  Alert,
  Divider,
  Spin,
} from 'antd';
import {
  InboxOutlined,
  FileAddOutlined,
} from '@ant-design/icons';
import axiosInstance from '../../api/axiosInstance';
import { useAuth } from '../../context/AuthContext';

const { TextArea } = Input;
const { Option } = Select;
const { Text } = Typography;
const { Dragger } = Upload;

/**
 * UploadDocumentModal Component - Modal upload tài liệu vào dự án
 *
 * ===== MAPPING BACKEND =====
 * Upload API: POST /api/v1/documents (multipart/form-data)
 * Backend: DocumentController.createDocument()
 *   → DocumentService.createDocument(metadataJson, file)
 *
 * Categories API: GET /api/v1/categories/organization/{orgId}
 * Backend: CategoryController.getCategoriesByOrganization()
 *   → CategoryService.getCategoriesByOrganization(orgId)
 *   → Returns List<CategoryResponse>
 *
 * ===== REQUEST FORMAT (BACKEND) =====
 * Part "metadata": JSON string với SNAKE_CASE fields:
 *   {
 *     "title": "string",           // Optional
 *     "content": "string",         // Optional
 *     "description": "string",     // Optional
 *     "category_id": Long,         // @NotNull - BẮT BUỘC
 *     "access_type": Integer,      // @NotNull - BẮT BUỘC (1-4)
 *     "document_type": String,     // @NotNull - BẮT BUỘC (enum code: "1"-"6")
 *     "total_page": Integer,       // Optional
 *     "project_id": Long           // Optional (liên kết với dự án)
 *   }
 * Part "file": MultipartFile (actual file)
 * 
 * ===== ENUM MAPPINGS =====
 *
 * DocumentType.java:
 *   - "1" = OUTGOING (Công văn đi)
 *   - "2" = INCOMING (Công văn đến)
 *   - "3" = NOTICE (Thông báo)
 *   - "4" = DECISION (Quyết định)
 *   - "5" = TRAINING_MATERIAL (Tài liệu đào tạo)
 *   - "6" = OTHER (Khác)
 *
 * AccessTypeEnum.java:
 *   - 1 = EXTERNAL (Bên ngoài)
 *   - 2 = PUBLIC (Công khai)
 *   - 3 = INTERNAL (Nội bộ)
 *   - 4 = PRIVATE (Riêng tư)
 *
 * ===== BUSINESS RULES =====
 * - categoryId là bắt buộc, category phải tồn tại
 * - User phải thuộc cùng organization với category
 * - Nếu projectId != null → tài liệu liên kết với project
 * - File được lưu qua FileSystemStorageService.store()
 * - Trạng thái khởi tạo: DRAFT (1)
 * - Version đầu tiên (v1) được tạo tự động
 *
 * ===== RBAC =====
 * - documents:create + documents:upload
 *
 * @param {Object} props
 * @param {boolean} props.visible - Trạng thái hiển thị modal
 * @param {number} props.projectId - ID dự án cần upload tài liệu
 * @param {Function} props.onCancel - Callback khi đóng modal
 * @param {Function} props.onSuccess - Callback khi upload thành công
 */
const UploadDocumentModal = ({ visible, projectId, onCancel, onSuccess }) => {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);

  /** File được chọn bởi user - Selected file by user */
  const [fileList, setFileList] = useState([]);

  /** Danh sách categories để chọn - Categories list */
  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(false);

  /** Error state cho categories - Error state for categories */
  const [categoriesError, setCategoriesError] = useState(null);

  /**
   * Lấy thông tin user hiện tại từ AuthContext
   *
   * Cần organizationId để gọi API lấy categories
   */
  const { user } = useAuth();

  // ============================================================
  // ENUM MAPPINGS
  // ============================================================

  /**
   * Danh sách loại tài liệu nghiệp vụ - MAPPING DocumentType.java
   *
   * ===== BACKEND ENUM =====
   * public enum DocumentType {
   *   OUTGOING("1", "Công văn đi"),
   *   INCOMING("2", "Công văn đến"),
   *   NOTICE("3", "Thông báo"),
   *   DECISION("4", "Quyết định"),
   *   TRAINING_MATERIAL("5", "Tài liệu đào tạo"),
   *   OTHER("6", "Khác");
   * }
   *
   * Value gửi lên Backend là code (String): "1", "2", "3", "4", "5", "6"
   */
  const documentTypes = [
    { value: '1', label: '📤 Công văn đi (Outgoing)' },
    { value: '2', label: '📥 Công văn đến (Incoming)' },
    { value: '3', label: '📢 Thông báo (Notice)' },
    { value: '4', label: '📋 Quyết định (Decision)' },
    { value: '5', label: '📚 Tài liệu đào tạo (Training Material)' },
    { value: '6', label: '📁 Khác (Other)' },
  ];

  /**
   * Danh sách loại truy cập - MAPPING AccessTypeEnum.java
   *
   * ===== BACKEND ENUM =====
   * public enum AccessTypeEnum {
   *   EXTERNAL(1),  // Bên ngoài
   *   PUBLIC(2),    // Công khai
   *   INTERNAL(3),  // Nội bộ
   *   PRIVATE(4);   // Riêng tư
   * }
   *
   * ===== GHI CHÚ =====
   * - Khi projectId != null: Backend sẽ tự động set confidentiality = PROJECT (5)
   * - accessType vẫn được giữ nguyên để xác định phạm vi cơ bản
   * - confidentiality được Backend tính toán từ accessType + projectId
   * 
   * Value gửi lên Backend là Integer: 1, 2, 3, 4
   */
  const accessTypes = useMemo(() => {
    const baseTypes = [
      {
        value: 3,
        label: '🏢 Nội bộ tổ chức (Internal)',
        description: 'Tất cả thành viên trong tổ chức có thể xem',
      },
      {
        value: 4,
        label: '🔒 Riêng tư (Private)',
        description: 'Chỉ bạn và người được chia sẻ mới xem được',
      },
      {
        value: 2,
        label: '🌐 Công khai (Public)',
        description: 'Tất cả người dùng trong hệ thống có thể xem',
      },
      {
        value: 1,
        label: '🌍 Ngoài tổ chức (External)',
        description: 'Có thể chia sẻ ra ngoài tổ chức',
      },
    ];
    
    // Nếu đang upload trong context dự án → thêm note vào description
    if (projectId) {
      return baseTypes.map((type) => ({
        ...type,
        description: type.description + ' (Tài liệu sẽ liên kết với dự án)',
      }));
    }

    return baseTypes;
  }, [projectId]);

  // ============================================================
  // DATA LOADING
  // ============================================================

  /**
   * Load danh sách categories khi mở modal
   *
   * ===== API MAPPING =====
   * Endpoint: GET /api/v1/categories/organization/{orgId}
   * Backend: CategoryController.getCategoriesByOrganization()
   *   → CategoryService.getCategoriesByOrganization(orgId)
   *   → Returns List<CategoryResponse>
   *
   * CategoryResponse fields:
   *   - id: Long
   *   - name: String
   *   - description: String
   *   - status: Integer
   *   - departmentId: Long
   *   - organizationId: Long
   *
   * ===== FALLBACK LOGIC =====
   * Nếu user không có organizationId, thử dùng departmentId
   *
   * ===== ERROR HANDLING =====
   * - 403: User không có quyền xem categories của org
   * - 404: Organization không tồn tại
   * - Network error: Hiển thị message và cho retry
   */
  useEffect(() => {
    if (visible) {
      loadCategories();
      // Reset form mỗi khi mở modal
      form.resetFields();
      setFileList([]);
      setCategoriesError(null);
    }
  }, [visible]);

  /**
   * Hàm load categories từ Backend
   */
  const loadCategories = async () => {
    // Lấy organizationId từ user context
    const orgId = user?.organization_id || user?.organizationId;
    const deptId = user?.department_id || user?.departmentId;

    if (!orgId && !deptId) {
      console.warn(
        '[UploadDocumentModal] User không có organization_id hoặc department_id'
      );
      setCategoriesError('Không thể xác định tổ chức/phòng ban của bạn.');
      return;
    }

    setLoadingCategories(true);
    setCategoriesError(null);

    try {
      let response;

      if (orgId) {
        // Ưu tiên dùng organization endpoint
        // API: GET /api/v1/categories/organization/{orgId}
        response = await axiosInstance.get(
          `/api/v1/categories/organization/${orgId}`
        );
      } else if (deptId) {
        // Fallback dùng department endpoint
        // API: GET /api/v1/categories/department/{deptId}
        response = await axiosInstance.get(
          `/api/v1/categories/department/${deptId}`
        );
      }

      // Response là List<CategoryResponse> (không phải Page)
      const catData = response?.data;

      if (Array.isArray(catData)) {
        // Lọc chỉ lấy categories có status = 1 (ACTIVE)
        const activeCategories = catData.filter(
          (cat) => cat.status === 1 || cat.status === undefined
        );
        setCategories(activeCategories);

        if (activeCategories.length === 0) {
          setCategoriesError(
            'Chưa có danh mục nào được tạo. Vui lòng liên hệ quản trị viên.'
          );
        }
      } else {
        setCategories([]);
        setCategoriesError('Không thể tải danh sách danh mục.');
      }
    } catch (error) {
      console.error('[UploadDocumentModal] Load categories error:', error);

      // Xử lý các loại lỗi cụ thể
      if (error.response?.status === 403) {
        setCategoriesError('Bạn không có quyền xem danh mục của tổ chức này.');
      } else if (error.response?.status === 404) {
        setCategoriesError('Tổ chức không tồn tại.');
      } else {
        setCategoriesError(
          'Không thể tải danh sách danh mục. Vui lòng thử lại.'
        );
      }

      setCategories([]);
    } finally {
      setLoadingCategories(false);
    }
  };

  // ============================================================
  // EVENT HANDLERS
  // ============================================================

  /**
   * Xử lý submit form upload
   *
   * ===== FORM DATA FORMAT =====
   * Tạo FormData với 2 parts:
   * Creates FormData with 2 parts:
   *
   * 1. "metadata": JSON string chứa DocumentCreateRequest
   *    JSON string containing DocumentCreateRequest
   *    {
   *      "title": "...",
   *      "description": "...",
   *      "category_id": 123,
   *      "access_type": 3,
   *      "document_type": "GENERAL",
   *      "project_id": 456
   *    }
   *
   * 2. "file": File thực tế (MultipartFile)
   *
   * ===== BACKEND PROCESSING =====
   * DocumentService.createDocument():
   * 1. Parse metadata JSON → DocumentCreateRequest
   * 2. Validate categoryId exists
   * 3. Check user belongs to same org as category
   * 4. Store file via FileSystemStorageService
   * 5. Create DocumentEntity with status = DRAFT
   * 6. Create initial DocumentVersionEntity (v1)
   * 7. Link to project nếu projectId != null
   * 8. Return DocumentResponse
   * 
   * ===== LƯU Ý QUAN TRỌNG =====
   * - accessType: Frontend gửi giá trị user chọn (1-4)
   * - confidentiality: Backend tự động tính từ accessType + projectId
   * - Không cần gửi confidentiality từ Frontend
   * 
   */
  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();

       // Validate file đã chọn
      if (fileList.length === 0) {
        message.warning('Vui lòng chọn file cần tải lên!');
        return;
      }

      setLoading(true);

      /**
       * Xây dựng metadata JSON
       *
       * ===== MAPPING VỚI DocumentCreateRequest.java =====
       * - title: String (optional)
       * - description: String (optional)
       * - category_id: Long (@NotNull)
       * - access_type: Integer (@NotNull) - Phạm vi truy cập
       * - document_type: String (@NotNull) - Loại tài liệu
       * - project_id: Long (optional) - Liên kết dự án
       * 
       * ===== CONFIDENTIALITY (BACKEND TỰ TÍNH) =====
       * Backend sẽ tự map:
       * - accessType=3 (INTERNAL) → confidentiality=2 (ORGANIZATION)
       * - accessType=4 (PRIVATE) → confidentiality=4 (PRIVATE)
       * - accessType=2 (PUBLIC) → confidentiality=1 (PUBLIC)
       * - accessType=1 (EXTERNAL) → confidentiality=6 (EXTERNAL)
       * - projectId != null → confidentiality=5 (PROJECT) - Ưu tiên cao nhất
       * 
       */
      const metadata = {
        title: values.title?.trim() || '',
        description: values.description?.trim() || '',
        category_id: values.categoryId,
        access_type: values.accessType, // @NotNull - bắt buộc
        document_type: values.documentType, // @NotNull - bắt buộc
        project_id: projectId, // Liên kết với dự án hiện tại (nếu có)
      };

      console.debug('[UploadDocumentModal] Uploading with metadata:', metadata);
      console.debug('[UploadDocumentModal] projectId:', projectId, 
        '→ Backend will auto-set confidentiality =', projectId ? 'PROJECT (5)' : 'from accessType');

      // Tạo FormData theo format backend yêu cầu
      const formData = new FormData();
      
      // Part 1: metadata (JSON Blob với Content-Type application/json)
      formData.append(
        'metadata',
        new Blob([JSON.stringify(metadata)], { type: 'application/json' })
      );

      // Part 2: file (actual file object)
      // Lấy file từ fileList (có thể là originFileObj hoặc file trực tiếp)
      const file = fileList[0].originFileObj || fileList[0];
      formData.append('file', file);

      // Gọi API POST /api/v1/documents (multipart)
      const response = await axiosInstance.post('/api/v1/documents', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      console.debug('[UploadDocumentModal] Upload success:', response.data);

      message.success('Tải lên tài liệu thành công!');

      // Reset form và fileList
      form.resetFields();
      setFileList([]);

      // Gọi callback thành công
      onSuccess?.();
    } catch (error) {
      console.error('[UploadDocumentModal] Upload error:', error);

      // Nếu là lỗi validation form → antd tự hiển thị
      if (error.errorFields) {
        return;
      }

      // Hiển thị lỗi từ server
      const errorMsg =
        error.response?.data?.message || 'Không thể tải lên tài liệu.';
      message.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Xử lý đóng modal - Reset state
   */
  const handleCancel = () => {
    form.resetFields();
    setFileList([]);
    setCategoriesError(null);
    onCancel();
  };

  /**
   * Cấu hình Upload Dragger - chỉ cho phép 1 file
   *
   * ===== FILE VALIDATION =====
   * - Max size: 50MB
   * - Sử dụng beforeUpload return false để ngăn upload tự động
   * - File được upload thủ công khi user click submit
   */
  const uploadProps = {
    maxCount: 1,
    fileList,
    beforeUpload: (file) => {
      // Validate file size (max 50MB)
      // Backend có thể có limit riêng trong application.yml
      const maxSizeMB = 50;
      const isLtMaxSize = file.size / 1024 / 1024 < maxSizeMB;

      if (!isLtMaxSize) {
        message.error(`File không được lớn hơn ${maxSizeMB}MB!`);
        return Upload.LIST_IGNORE;
      }

      // Return false để ngăn upload tự động
      return false;
    },
    onChange: ({ fileList: newFileList }) => {
      setFileList(newFileList);
    },
    onRemove: () => {
      setFileList([]);
    },
  };

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <Modal
      title={
        <Space>
          <FileAddOutlined />
          <span>Tải lên tài liệu vào dự án</span>
        </Space>
      }
      open={visible}
      onOk={handleSubmit}
      onCancel={handleCancel}
      confirmLoading={loading}
      okText="Tải lên"
      cancelText="Hủy"
      width={620}
      destroyOnClose
      maskClosable={false}
      okButtonProps={{
        disabled: fileList.length === 0 || categories.length === 0,
      }}
    >
      {/* Thông báo - Alert */}
      <Alert
        type="info"
        showIcon
        message="Lưu ý khi upload tài liệu"
        description={
          <span>
            Tài liệu sẽ được liên kết với dự án hiện tại (ID:{' '}
            <Text code>{projectId}</Text>). Trạng thái khởi tạo là{' '}
            <Text strong>Nháp (DRAFT)</Text>. Bạn cần trình duyệt để tài liệu
            được phê duyệt.
          </span>
        }
        style={{ marginBottom: 16 }}
      />

      {/* Hiển thị lỗi categories nếu có - Show categories error if any */}
      {categoriesError && (
        <Alert
          type="warning"
          showIcon
          message={categoriesError}
          style={{ marginBottom: 16 }}
          action={
            <Button size="small" onClick={loadCategories}>
              Thử lại
            </Button>
          }
        />
      )}

      <Spin spinning={loadingCategories} tip="Đang tải danh mục...">
        <Form form={form} layout="vertical" requiredMark="optional">
          {/* Tiêu đề tài liệu - Document title */}
          <Form.Item
            name="title"
            label="Tiêu đề tài liệu"
            rules={[
              { max: 255, message: 'Tiêu đề tối đa 255 ký tự!' },
            ]}
          >
            <Input
              placeholder="Nhập tiêu đề tài liệu (tùy chọn)..."
              maxLength={255}
              showCount
            />
          </Form.Item>

          {/* Mô tả - Description */}
          <Form.Item
            name="description"
            label="Mô tả"
            rules={[{ max: 1000, message: 'Mô tả tối đa 1000 ký tự!' }]}
          >
            <TextArea
              placeholder="Nhập mô tả tài liệu (tùy chọn)..."
              rows={3}
              maxLength={1000}
              showCount
            />
          </Form.Item>

          {/* Danh mục - Category (bắt buộc theo Backend) */}
          <Form.Item
            name="categoryId"
            label="Danh mục"
            rules={[{ required: true, message: 'Vui lòng chọn danh mục!' }]}
            extra="Danh mục dùng để phân loại tài liệu trong hệ thống."
          >
            <Select
              placeholder="Chọn danh mục tài liệu..."
              showSearch
              optionFilterProp="label"
              loading={loadingCategories}
              disabled={categories.length === 0}
              notFoundContent={
                loadingCategories ? (
                  <Spin size="small" />
                ) : (
                  'Không có danh mục'
                )
              }
            >
              {categories.map((cat) => (
                <Option key={cat.id} value={cat.id} label={cat.name}>
                  <Space direction="vertical" size={0}>
                    <Text strong>{cat.name}</Text>
                    {cat.description && (
                      <Text type="secondary" style={{ fontSize: 11 }}>
                        {cat.description}
                      </Text>
                    )}
                  </Space>
                </Option>
              ))}
            </Select>
          </Form.Item>

          {/* Loại tài liệu nghiệp vụ - Document Type (BẮT BUỘC theo Backend) */}
          <Form.Item
            name="documentType"
            label="Loại tài liệu"
            rules={[{ required: true, message: 'Vui lòng chọn loại tài liệu!' }]}
            extra="Phân loại theo nghiệp vụ: Công văn đi/đến, Thông báo, Quyết định... (bắt buộc)."
          >
            <Select placeholder="Chọn loại tài liệu...">
              {documentTypes.map((dt) => (
                <Option key={dt.value} value={dt.value}>
                  {dt.label}
                </Option>
              ))}
            </Select>
          </Form.Item>

          {/* Quyền truy cập - Access Type */}
          <Form.Item
            name="accessType"
            label="Phạm vi truy cập"
            initialValue={3} // Default: INTERNAL (3) - Nội bộ tổ chức
            rules={[
              { required: true, message: 'Vui lòng chọn phạm vi truy cập!' },
            ]}
            extra={
              projectId ? (
                <span style={{ color: '#1890ff' }}>
                  📁 Tài liệu này sẽ được liên kết với dự án. Backend sẽ tự động
                  cấu hình quyền truy cập phù hợp.
                </span>
              ) : (
                'Xác định ai có thể xem tài liệu này (bắt buộc).'
              )
            }
          >
            <Select placeholder="Chọn phạm vi truy cập...">
              {accessTypes.map((at) => (
                <Option key={at.value} value={at.value}>
                  <Space direction="vertical" size={0}>
                    <span>{at.label}</span>
                    <Text type="secondary" style={{ fontSize: 11 }}>
                      {at.description}
                    </Text>
                  </Space>
                </Option>
              ))}
            </Select>
          </Form.Item>

          <Divider style={{ margin: '12px 0' }} />

          {/* File upload area */}
          <Form.Item
            label="Tập tin đính kèm"
            required
            help={
              fileList.length === 0
                ? 'Vui lòng kéo thả hoặc chọn file (tối đa 50MB)'
                : undefined
            }
            validateStatus={fileList.length === 0 ? 'warning' : 'success'}
          >
            <Dragger {...uploadProps}>
              <p className="ant-upload-drag-icon">
                <InboxOutlined />
              </p>
              <p className="ant-upload-text">
                Kéo thả file vào đây hoặc bấm để chọn
              </p>
              <p className="ant-upload-hint">
                Hỗ trợ: PDF, DOCX, XLSX, PPTX, PNG, JPG, ZIP... (Tối đa 50MB)
              </p>
            </Dragger>
          </Form.Item>
        </Form>
      </Spin>
    </Modal>
  );
};

export default UploadDocumentModal;