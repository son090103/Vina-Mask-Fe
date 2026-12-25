import type { AclRole } from "@share/types";
import { API } from "../config/api";
import { api, tokenStore } from "../libs/ajax";

export type Me = {
  id: number;
  email: string;
  full_name: string;
  acl_roles: AclRole[]; // 1 user có thể có nhiều quyền
  is_active: boolean;
};

type LoginResult = { accessToken: string; refreshToken: string };

export const authApi = {
  async login(email: string, password: string) {
    const data = await api<LoginResult>(API.AUTH.LOGIN, {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    tokenStore.save(data.accessToken, data.refreshToken);
  },
  me: () => api<Me>(API.AUTH.ME),
  // Tự sửa hồ sơ: đổi tên và/hoặc đổi mật khẩu (kèm mật khẩu hiện tại)
  updateProfile: (body: {
    full_name?: string;
    current_password?: string;
    new_password?: string;
  }) => api<Me>(API.PROFILE, { method: "PUT", body: JSON.stringify(body) }),
  async logout() {
    const refreshToken = tokenStore.refresh;
    try {
      if (tokenStore.access) {
        await api(API.AUTH.LOGOUT, {
          method: "POST",
          body: JSON.stringify({ refreshToken }),
        });
      }
    } finally {
      tokenStore.clear();
    }
  },
};
