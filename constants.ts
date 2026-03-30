export const FIELD_LABELS: Record<string, string> = {
  name: 'الاسم الكامل',
  phone: 'رقم الهاتف',
  membership_number: 'رقم العضوية',
  emergency_phone: 'هاتف الطوارئ',
  email: 'البريد الإلكتروني',
  governorate: 'المحافظة',
  status: 'الحالة',
  is_banned: 'محظور',
  personal_photo_url: 'الصورة الشخصية',
  created_at: 'تاريخ التسجيل',
  last_login: 'آخر ظهور'
};

export const REGISTRATION_FIELDS = [
  { id: 'first_name', label: 'الاسم الأول', type: 'text', required: true, grid: true, autoComplete: 'given-name' },
  { id: 'middle_name', label: 'اسم الأب', type: 'text', required: true, grid: true, autoComplete: 'additional-name' },
  { id: 'last_name', label: 'اللقب', type: 'text', required: true, grid: true, autoComplete: 'family-name' },
  { id: 'membership_number', label: 'رقم العضوية', type: 'text', required: true },
  { id: 'phone', label: 'رقم الهاتف', type: 'tel', required: true, autoComplete: 'tel' },
  { id: 'emergency_phone', label: 'هاتف الطوارئ', type: 'tel', required: true, autoComplete: 'tel' },
  { id: 'email', label: 'البريد الإلكتروني', type: 'email', required: true, autoComplete: 'email' },
  { id: 'password', label: 'كلمة المرور', type: 'password', required: true, autoComplete: 'new-password' },
  { id: 'confirmPassword', label: 'تأكيد كلمة المرور', type: 'password', required: true, autoComplete: 'new-password' },
  { id: 'governorate', label: 'المحافظة', type: 'select', required: true },
];
