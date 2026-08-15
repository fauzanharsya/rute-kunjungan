export interface ProfileEditValues {
  fullName: string;
  currentPassword: string;
  newPassword: string;
  confirmNewPassword: string;
}

export type ProfileEditField = keyof ProfileEditValues;

export type ProfileEditErrors = Partial<Record<ProfileEditField, string>>;

export interface ProfileEditValidation {
  errors: ProfileEditErrors;
  normalizedFullName: string;
  passwordRequested: boolean;
}

export function validateProfileEdit(
  values: ProfileEditValues,
): ProfileEditValidation {
  const errors: ProfileEditErrors = {};
  const normalizedFullName = values.fullName.trim();
  const passwordRequested = Boolean(
    values.currentPassword || values.newPassword || values.confirmNewPassword,
  );

  if (!normalizedFullName) {
    errors.fullName = "Nama lengkap wajib diisi.";
  } else if (normalizedFullName.length > 120) {
    errors.fullName = "Nama lengkap maksimal 120 karakter.";
  }

  if (passwordRequested) {
    if (!values.currentPassword.trim()) {
      errors.currentPassword = "Kata sandi saat ini wajib diisi.";
    }
    if (!values.newPassword) {
      errors.newPassword = "Kata sandi baru wajib diisi.";
    } else if (values.newPassword.length < 8) {
      errors.newPassword = "Kata sandi baru minimal 8 karakter.";
    } else if (values.currentPassword === values.newPassword) {
      errors.newPassword = "Kata sandi baru harus berbeda dari kata sandi saat ini.";
    }
    if (!values.confirmNewPassword) {
      errors.confirmNewPassword = "Konfirmasi kata sandi baru wajib diisi.";
    } else if (values.confirmNewPassword !== values.newPassword) {
      errors.confirmNewPassword = "Konfirmasi kata sandi baru tidak cocok.";
    }
  }

  return { errors, normalizedFullName, passwordRequested };
}
