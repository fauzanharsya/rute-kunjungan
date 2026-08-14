export type ProfileClientErrorCode =
  | "API_ERROR"
  | "INVALID_RESPONSE"
  | "NETWORK_ERROR";

export class ProfileClientError extends Error {
  constructor(
    message: string,
    public readonly code: ProfileClientErrorCode,
    public readonly status?: number,
    public readonly apiCode?: string,
  ) {
    super(message);
    this.name = "ProfileClientError";
  }
}

export class ProfileModeError extends Error {
  public readonly code = "PROFILE_MODE_UNAVAILABLE" as const;

  constructor(message = "Profil akun tidak tersedia dalam mode saat ini.") {
    super(message);
    this.name = "ProfileModeError";
  }
}

export class ProfileStaleOperationError extends Error {
  public readonly code = "STALE_OPERATION" as const;

  constructor(message = "Operasi profil dibatalkan karena konteks akun berubah.") {
    super(message);
    this.name = "ProfileStaleOperationError";
  }
}
