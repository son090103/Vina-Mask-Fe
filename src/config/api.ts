export const API_BASE_URL = (import.meta.env.VITE_API_URL ?? "").replace(
  /\/+$/,
  "",
);

export const API = Object.freeze({
  AUTH: Object.freeze({
    LOGIN: "/api/auth/login",
    REFRESH: "/api/auth/refresh",
    ME: "/api/auth/me",
    LOGOUT: "/api/auth/logout",
  }),
  MEMBERS: Object.freeze({
    LIST: "/api/members",
    DETAIL: (id: number | string) => `/api/members/${id}`,
    EXPORT: "/api/members/export/excel",
  }),
  EVALUATIONS: Object.freeze({
    REPORT: "/api/evaluations",
    EXPORT: "/api/evaluations/export/excel",
  }),
  TASKS: Object.freeze({
    LIST: "/api/tasks",
    DETAIL: (id: number | string) => `/api/tasks/${id}`,
    STATUS: (id: number | string) => `/api/tasks/${id}/status`,
    SUBMISSION: (id: number | string) => `/api/tasks/${id}/submission`,
    EXTENSIONS: (id: number | string) => `/api/tasks/${id}/extensions`,
    APPROVAL: (id: number | string) => `/api/tasks/${id}/approval`,
    ASSIGNEES: "/api/tasks/assignees",
    FILE: (id: number | string, fileId: number | string) =>
      `/api/tasks/${id}/files/${fileId}`,
  }),
  NOTIFICATIONS: Object.freeze({
    LIST: "/api/notifications",
    READ: (id: number | string) => `/api/notifications/${id}/read`,
    READ_ALL: "/api/notifications/read-all",
  }),
  PROFILE: "/api/profile",
});

export const apiUrl = (path: string) => `${API_BASE_URL}${path}`;
