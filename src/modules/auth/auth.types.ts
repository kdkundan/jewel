export interface LoginRequest {
  email: string;
  password: string;
}

export interface SignupRequest {
  email: string;
  password: string;
  name: {
    first: string;
    middle?: string;
    last: string;
  };
  phone?: {
    number: string;
    countryCode: string;
  };
}

export interface AuthResponse {
  user: {
    _id: string;
    email: string;
    role: string;
  };
}
