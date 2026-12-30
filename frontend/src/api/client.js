const API_BASE = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'UNKNOWN' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, options);
  } catch {
    throw new ApiError(
      'Cannot reach the FastAPI backend at http://127.0.0.1:8000. Make sure the backend server is running.',
      { status: 0, code: 'NETWORK_ERROR' }
    );
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json().catch(() => null);
  }

  if (!response.ok) {
    const message =
      data?.detail || `Request failed with status ${response.status}.`;
    const code = data?.error_code || (response.status === 503 ? 'MISSING_API_KEY' : 'HTTP_ERROR');
    throw new ApiError(message, { status: response.status, code });
  }

  return data;
}

export function fetchHealth() {
  return request('/health');
}

export function fetchDocuments() {
  return request('/documents');
}

export function uploadPdf(file) {
  const formData = new FormData();
  formData.append('file', file);
  return request('/upload', {
    method: 'POST',
    body: formData,
  });
}

export function deleteDocument(filename) {
  return request(`/documents/${encodeURIComponent(filename)}`, {
    method: 'DELETE',
  });
}

export function sendChatQuery({ query, filename = null }) {
  return request('/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query,
      filename: filename || null,
      top_k: 4,
    }),
  });
}

export function generateStudyAid({ filename, mode }) {
  return request('/generate-study-aid', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename, mode }),
  });
}
