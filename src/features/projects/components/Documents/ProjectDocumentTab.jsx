import React, { useState, useEffect, useCallback } from 'react';
import {
  Table,
  Button,
  Space,
  Tag,
  Typography,
  Card,
  Row,
  Col,
  Input,
  Select,
  message,
  Tooltip,
  Badge,
  Empty,
} from 'antd';
import {
  PlusOutlined,
  FileOutlined,
  SearchOutlined,
  ReloadOutlined,
  DownloadOutlined,
  FilePdfOutlined,
  FileWordOutlined,
  FileExcelOutlined,
  FileImageOutlined,
  FileUnknownOutlined,
} from '@ant-design/icons';
import { projectApi } from '../../api';
import axiosInstance from '../../api/axiosInstance';
import UploadDocumentModal from './UploadDocumentModal';
import { PROJECT_STATUS, PAGINATION } from '../../constants';

const { Title, Text } = Typography;
const { Option } = Select;

/**
 * Mapping loại tài liệu - KHỚP VỚI Backend DocumentType.java
 *
 * Backend enum code → Display label
 */
const DOCUMENT_TYPE_LABEL = {
  '1': 'Công văn đi',
  '2': 'Công văn đến',
  '3': 'Thông báo',
  '4': 'Quyết định',
  '5': 'Tài liệu đào tạo',
  '6': 'Khác',
  // Fallback cho enum name (nếu Backend trả về name thay vì code)
  'OUTGOING': 'Công văn đi',
  'INCOMING': 'Công văn đến',
  'NOTICE': 'Thông báo',
  'DECISION': 'Quyết định',
  'TRAINING_MATERIAL': 'Tài liệu đào tạo',
  'OTHER': 'Khác',
};

const DOCUMENT_TYPE_COLOR = {
  '1': 'blue',
  '2': 'green',
  '3': 'orange',
  '4': 'purple',
  '5': 'cyan',
  '6': 'default',
  'OUTGOING': 'blue',
  'INCOMING': 'green',
  'NOTICE': 'orange',
  'DECISION': 'purple',
  'TRAINING_MATERIAL': 'cyan',
  'OTHER': 'default',
};

/**
 * Mapping trạng thái tài liệu (từ DocumentStatus enum trong Backend)
 */
const DOCUMENT_STATUS = {
  DRAFT: 1,
  PENDING: 2,
  APPROVED: 3,
  REJECTED: 4,
  PUBLISHED: 5,
  ARCHIVED: 6,
  LOCKED: 7,
};

const DOCUMENT_STATUS_LABEL = {
  1: 'Nháp',
  2: 'Chờ duyệt',
  3: 'Đã duyệt',
  4: 'Từ chối',
  5: 'Công khai',
  6: 'Lưu trữ',
  7: 'Đã khóa',
};

const DOCUMENT_STATUS_COLOR = {
  1: 'default',
  2: 'processing',
  3: 'success',
  4: 'error',
  5: 'blue',
  6: 'orange',
  7: 'volcano',
};

/**
 * ProjectDocumentTab Component - Tab hiển thị & quản lý tài liệu thuộc dự án
 *
 * Maps to: GET /api/v1/projects/{projectId}/documents
 * Backend: ProjectController.getProjectDocuments()
 *   → ProjectService.getProjectDocuments(projectId, status, keyword, pageable)
 *
 * Response: Page<DocumentResponse>
 *
 * Upload: POST /api/v1/documents (multipart/form-data)
 * Backend: DocumentController.createDocument()
 *
 * Download: GET /api/v1/documents/{id}/download
 * Backend: DocumentController.downloadFile()
 *
 * @param {Object} props
 * @param {Object} props.project - ProjectResponse (dữ liệu dự án hiện tại)
 * @param {Function} props.onProjectChanged - Callback khi dữ liệu thay đổi (reload ProjectInfoCard)
 */
const ProjectDocumentTab = ({ project, onProjectChanged }) => {
  // ============================================================
  // STATE MANAGEMENT
  // ============================================================

  /** Danh sách tài liệu - Documents list */
  const [documents, setDocuments] = useState([]);

  /** Tổng số bản ghi (phân trang) - Total records count */
  const [total, setTotal] = useState(0);

  /** Trạng thái loading bảng - Table loading */
  const [loading, setLoading] = useState(false);

  /** Trang hiện tại (0-based cho API, 1-based cho Ant Table) - Current page */
  const [currentPage, setCurrentPage] = useState(1);

  /** Số bản ghi mỗi trang - Page size */
  const [pageSize, setPageSize] = useState(PAGINATION.DEFAULT_PAGE_SIZE);

  /** Bộ lọc trạng thái - Status filter */
  const [filterStatus, setFilterStatus] = useState(null);

  /** Từ khóa tìm kiếm - Search keyword */
  const [searchKeyword, setSearchKeyword] = useState('');

  /** Trạng thái modal upload - Upload modal visibility */
  const [uploadModalVisible, setUploadModalVisible] = useState(false);

  // ============================================================
  // DATA LOADING
  // ============================================================

  /**
   * Load danh sách tài liệu theo dự án (phân trang + lọc)
   *
   * API: GET /api/v1/projects/{projectId}/documents?status=&keyword=&page=&size=&sort=
   * Backend: ProjectService.getProjectDocuments()
   *
   * Params mapping:
   * - status: Integer (1=DRAFT, 2=PENDING, ...) → @RequestParam Integer status
   * - keyword: String → @RequestParam String keyword (search in title)
   * - page: 0-based → Spring Pageable.page
   * - size: page size → Spring Pageable.size
   * - sort: e.g., "createdAt,desc" → Spring Pageable.sort
   */
  const loadDocuments = useCallback(async () => {
    if (!project?.id) return;

    setLoading(true);
    try {
      const params = {
        page: currentPage - 1, // Ant Table 1-based → Spring 0-based
        size: pageSize,
        sort: 'createdAt,desc',
      };

      // Thêm filter status nếu có
      if (filterStatus !== null && filterStatus !== undefined) {
        params.status = filterStatus;
      }

      // Thêm keyword nếu có
      if (searchKeyword.trim()) {
        params.keyword = searchKeyword.trim();
      }

      const response = await projectApi.getProjectDocuments(project.id, params);
      const pageData = response.data;

      setDocuments(pageData.content || []);
      setTotal(pageData.totalElements || 0);
    } catch (error) {
      console.error('Load project documents error:', error);
      message.error('Không thể tải danh sách tài liệu.');
    } finally {
      setLoading(false);
    }
  }, [project?.id, currentPage, pageSize, filterStatus, searchKeyword]);

  /**
   * Load documents khi component mount hoặc khi filter/page thay đổi
   */
  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  // ============================================================
  // EVENT HANDLERS
  // ============================================================

  /**
   * Xử lý tìm kiếm - Reset về trang 1
   */
  const handleSearch = () => {
    setCurrentPage(1);
    // loadDocuments sẽ tự trigger qua useEffect
  };

  /**
   * Xử lý đổi bộ lọc status - Reset về trang 1
   */
  const handleStatusChange = (value) => {
    setFilterStatus(value);
    setCurrentPage(1);
  };

  /**
   * Xử lý reset tất cả bộ lọc
   */
  const handleResetFilters = () => {
    setSearchKeyword('');
    setFilterStatus(null);
    setCurrentPage(1);
  };

  /**
   * Xử lý phân trang thay đổi
   */
  const handleTableChange = (pagination) => {
    setCurrentPage(pagination.current);
    setPageSize(pagination.pageSize);
  };

  /**
   * Xử lý upload thành công
   */
  const handleUploadSuccess = () => {
    setUploadModalVisible(false);
    loadDocuments();
    onProjectChanged?.();
  };

  /**
   * Xử lý download file
   * Handle file download
   *
   * API: GET /api/v1/documents/{id}/download
   * Backend: DocumentController.downloadFile() → DocumentService.downloadDocumentFile()
   *
   * @param {Object} record - DocumentResponse row
   */
  const handleDownload = async (record) => {
    try {
      const response = await axiosInstance.get(`/api/v1/documents/${record.id}/download`, {
        responseType: 'blob',
      });

      // Tạo link download từ blob response
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute(
        'download',
        record.original_filename || record.title || `document-${record.id}`
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      message.success('Tải file thành công!');
    } catch (error) {
      console.error('Download error:', error);
      message.error('Không thể tải file.');
    }
  };

  // ============================================================
  // COMPUTED VALUES
  // ============================================================

  /** Dự án có đang ACTIVE không - Is project active */
  const isProjectActive = project?.status === PROJECT_STATUS.ACTIVE;

  // ============================================================
  // HELPER: Icon file theo loại
  // ============================================================

  const getFileIcon = (type) => {
    if (!type) return <FileUnknownOutlined style={{ color: '#8c8c8c' }} />;
    const t = type.toLowerCase();
    if (t === 'pdf') return <FilePdfOutlined style={{ color: '#ff4d4f' }} />;
    if (t === 'doc' || t === 'docx') return <FileWordOutlined style={{ color: '#1890ff' }} />;
    if (t === 'xls' || t === 'xlsx') return <FileExcelOutlined style={{ color: '#52c41a' }} />;
    if (['png', 'jpg', 'jpeg', 'gif', 'bmp', 'svg'].includes(t))
      return <FileImageOutlined style={{ color: '#722ed1' }} />;
    return <FileOutlined style={{ color: '#1890ff' }} />;
  };

  // ============================================================
  // TABLE COLUMNS
  // ============================================================

  const columns = [
    {
      title: 'ID',
      dataIndex: 'id',
      key: 'id',
      width: 60,
      sorter: (a, b) => a.id - b.id,
    },
    {
      title: 'Tài liệu',
      key: 'title',
      ellipsis: true,
      render: (_, record) => (
        <Space>
          {getFileIcon(record.type)}
          <div>
            <Text strong style={{ fontSize: 13 }}>
              {record.title || 'Không có tiêu đề'}
            </Text>
            {record.original_filename && (
              <div>
                <Text type="secondary" style={{ fontSize: 11 }}>
                  {record.original_filename}
                </Text>
              </div>
            )}
          </div>
        </Space>
      ),
    },
    {
      title: 'Loại',
      dataIndex: 'type',
      key: 'type',
      width: 80,
      render: (type) =>
        type ? (
          <Tag>{type.toUpperCase()}</Tag>
        ) : (
          <Text type="secondary">-</Text>
        ),
    },
    {
      /**
       * Cột Loại tài liệu - CẬP NHẬT để hiển thị đúng
       *
       * Backend trả về field: document_type (có thể là code "1"-"6" hoặc enum name)
       */
      title: 'Loại tài liệu',
      dataIndex: 'document_type',
      key: 'document_type',
      width: 140,
      render: (docType) => {
        if (!docType) return <Text type="secondary">-</Text>;

        const label = DOCUMENT_TYPE_LABEL[docType] || docType;
        const color = DOCUMENT_TYPE_COLOR[docType] || 'default';

        return <Tag color={color}>{label}</Tag>;
      },
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status) => (
        <Tag color={DOCUMENT_STATUS_COLOR[status] || 'default'}>
          {DOCUMENT_STATUS_LABEL[status] || `Status ${status}`}
        </Tag>
      ),
    },
    {
      title: 'Phiên bản',
      dataIndex: 'latest_version',
      key: 'latest_version',
      width: 90,
      align: 'center',
      render: (version) =>
        version ? (
          <Badge count={`v${version}`} style={{ backgroundColor: '#1890ff' }} />
        ) : (
          <Text type="secondary">-</Text>
        ),
    },
    {
      title: 'Thao tác',
      key: 'actions',
      width: 100,
      align: 'center',
      render: (_, record) => (
        <Space>
          <Tooltip title="Tải xuống">
            <Button
              type="link"
              size="small"
              icon={<DownloadOutlined />}
              onClick={() => handleDownload(record)}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  // ============================================================
  // RENDER
  // ============================================================

  return (
    <div>
      {/* Header: Tiêu đề + Nút Upload */}
      <Card size="small" style={{ marginBottom: 16 }}>
        <Row justify="space-between" align="middle" gutter={[16, 12]}>
          <Col>
            <Space>
              <Title level={5} style={{ margin: 0 }}>
                <FileOutlined /> Tài liệu dự án
              </Title>
              <Badge
                count={total}
                showZero
                style={{ backgroundColor: '#1890ff' }}
              />
            </Space>
          </Col>
          <Col>
            <Space>
              {/* Nút upload tài liệu - Upload document button */}
              {isProjectActive && (
                <Button
                  type="primary"
                  icon={<PlusOutlined />}
                  onClick={() => setUploadModalVisible(true)}
                >
                  Tải lên tài liệu
                </Button>
              )}
              {/* Nút reload - Reload button */}
              <Button
                icon={<ReloadOutlined />}
                onClick={loadDocuments}
                loading={loading}
              >
                Làm mới
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      {/* Bộ lọc - Filters */}
      <Card size="small" style={{ marginBottom: 16 }}>
        <Row gutter={[12, 12]} align="middle">
          <Col flex="auto">
            <Input
              placeholder="Tìm kiếm theo tiêu đề..."
              prefix={<SearchOutlined />}
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              onPressEnter={handleSearch}
              allowClear
              style={{ maxWidth: 350 }}
            />
          </Col>
          <Col>
            <Select
              placeholder="Trạng thái"
              value={filterStatus}
              onChange={handleStatusChange}
              allowClear
              style={{ width: 150 }}
            >
              {Object.entries(DOCUMENT_STATUS_LABEL).map(([val, label]) => (
                <Option key={val} value={Number(val)}>
                  {label}
                </Option>
              ))}
            </Select>
          </Col>
          <Col>
            <Button onClick={handleResetFilters}>Xóa bộ lọc</Button>
          </Col>
        </Row>
      </Card>

      {/* Bảng tài liệu - Documents table */}
      <Table
        columns={columns}
        dataSource={documents}
        rowKey="id"
        loading={loading}
        pagination={{
          current: currentPage,
          pageSize: pageSize,
          total: total,
          showSizeChanger: true,
          showTotal: (tot, range) =>
            `${range[0]}-${range[1]} / ${tot} tài liệu`,
          pageSizeOptions: ['5', '10', '20', '50'],
        }}
        onChange={handleTableChange}
        locale={{
          emptyText: (
            <Empty
              description="Chưa có tài liệu nào trong dự án"
              image={Empty.PRESENTED_IMAGE_SIMPLE}
            />
          ),
        }}
        size="middle"
        scroll={{ x: 800 }}
      />

      {/* Modal upload tài liệu - Upload document modal */}
      <UploadDocumentModal
        visible={uploadModalVisible}
        projectId={project?.id}
        onCancel={() => setUploadModalVisible(false)}
        onSuccess={handleUploadSuccess}
      />
    </div>
  );
};

export default ProjectDocumentTab;