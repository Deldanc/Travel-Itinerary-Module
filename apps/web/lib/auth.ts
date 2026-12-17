export type AuthUser = {
  id: string;
  agency_id: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: "super_admin" | "agency_admin" | "sales_executive" | "operations" | "finance" | "supplier" | "customer";
  email_verified: boolean;
  phone_verified: boolean;
  is_active: boolean;
  locked_until: string | null;
  last_login_at: string | null;
  created_at: string;
};

export type AuthResponse = {
  access_token: string;
  token_type: "bearer";
  user: AuthUser;
};

export type OtpDelivery = {
  channel: string;
  destination: string;
  expires_in_seconds: number;
  resend_after_seconds: number;
  dev_otp?: string | null;
};

export type RegistrationResponse = {
  user: AuthUser;
  email_verification: OtpDelivery;
  phone_verification_pending: boolean;
  message: string;
};

export type OtpVerifyResponse = {
  user: AuthUser;
  next_step: string;
  phone_verification?: OtpDelivery | null;
  message: string;
};

export type LoginPayload = {
  identifier: string;
  password: string;
  remember_me?: boolean;
};

export type RegisterPayload = {
  agency_name: string;
  agency_type: string;
  country: string;
  owner_name: string;
  owner_email: string;
  contact_number: string;
  password: string;
  confirm_password: string;
};

export type WorkspaceUsersResponse = {
  items: AuthUser[];
  total: number;
};

export type CreateWorkspaceUserPayload = {
  full_name: string;
  email: string;
  phone?: string | null;
  role: AuthUser["role"];
  password: string;
};

export type SecurityOverview = {
  user: AuthUser;
  active_sessions: Array<{
    id: string;
    ip_address: string | null;
    browser: string | null;
    device: string | null;
    last_activity: string;
    created_at: string;
    expires_at: string;
  }>;
  login_history: Array<{
    id: string;
    identifier: string | null;
    ip_address: string | null;
    browser: string | null;
    device: string | null;
    country: string | null;
    status: string;
    reason: string | null;
    logout_at: string | null;
    created_at: string;
  }>;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/v1${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...init.headers
      }
    });
  } catch {
    throw new Error(`Cannot reach VoyageOS API at ${API_URL}. Start FastAPI on port 8000 and refresh.`);
  }

  if (!response.ok) {
    let message = "Request failed";
    try {
      const body = (await response.json()) as { detail?: string | string[] };
      message = Array.isArray(body.detail) ? body.detail.join(", ") : body.detail ?? message;
    } catch {
      message = response.statusText || message;
    }
    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export function login(payload: LoginPayload): Promise<AuthResponse> {
  return request<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function googleLogin(credential: string): Promise<AuthResponse> {
  return request<AuthResponse>("/auth/google", {
    method: "POST",
    body: JSON.stringify({ credential, remember_me: true })
  });
}

export function register(payload: RegisterPayload): Promise<RegistrationResponse> {
  return request<RegistrationResponse>("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function verifyEmail(userId: string, otp: string) {
  return request<OtpVerifyResponse>("/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ user_id: userId, otp })
  });
}

export function verifyPhone(userId: string, otp: string) {
  return request<OtpVerifyResponse>("/auth/verify-phone", {
    method: "POST",
    body: JSON.stringify({ user_id: userId, otp })
  });
}

export function resendEmailOtp(userId: string) {
  return request<OtpDelivery>("/auth/resend-email-otp", {
    method: "POST",
    body: JSON.stringify({ user_id: userId })
  });
}

export function resendPhoneOtp(userId: string) {
  return request<OtpDelivery>("/auth/resend-phone-otp", {
    method: "POST",
    body: JSON.stringify({ user_id: userId })
  });
}

export function getMe(token: string): Promise<AuthUser> {
  return request<AuthUser>("/auth/me", {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });
}

export function logout(token: string): Promise<void> {
  return request<void>("/auth/logout", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`
    }
  });
}

export function listWorkspaceUsers(token: string): Promise<WorkspaceUsersResponse> {
  return request<WorkspaceUsersResponse>("/auth/users", {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });
}

export function createWorkspaceUser(token: string, payload: CreateWorkspaceUserPayload): Promise<AuthUser> {
  return request<AuthUser>("/auth/users", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(payload)
  });
}

export function getSecurityOverview(token: string): Promise<SecurityOverview> {
  return request<SecurityOverview>("/auth/security", {
    headers: {
      Authorization: `Bearer ${token}`
    }
  });
}
