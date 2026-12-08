export type CustomerStatus = 'ACTIVE' | 'ARCHIVED';
export interface CustomerWrite {
  fullName: string;
  phone: string | null;
  defaultAddress: string | null;
  zaloName: string | null;
  tiktokId: string | null;
  threadsId: string | null;
  facebookName: string | null;
  instagramId: string | null;
  note: string | null;
}
export const SOCIAL_FIELDS = [
  { key: 'zaloName', label: 'Tên Zalo', shortLabel: 'Zalo', max: 150 },
  { key: 'tiktokId', label: 'Tên TikTok', shortLabel: 'TikTok', max: 100 },
  { key: 'threadsId', label: 'Tên Threads', shortLabel: 'Threads', max: 100 },
  { key: 'facebookName', label: 'Tên Facebook', shortLabel: 'Facebook', max: 150 },
  { key: 'instagramId', label: 'Tên Instagram', shortLabel: 'Instagram', max: 100 },
] as const;
export interface CustomerMutation extends CustomerWrite {
  confirmDuplicatePhone?: boolean;
  confirmedPhone?: string;
}
export interface CustomerSummary {
  trashable?: boolean;
  orderCount?: number | null;
  zaloName: string | null;
  tiktokId: string | null;
  threadsId: string | null;
  facebookName: string | null;
  instagramId: string | null;
  id: string;
  customerCode: string;
  fullName: string;
  phone: string | null;
  defaultAddress: string | null;
  status: CustomerStatus;
  version: number;
  createdAt: string;
}
export interface CustomerDetail extends CustomerSummary {
  note: string | null;
  createdBy: string | null;
  updatedAt: string;
}
export interface DuplicateSummary {
  id: string;
  customerCode: string;
  fullName: string;
  phone: string;
  status: CustomerStatus;
}
export interface Page<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}
export interface CustomerFilter {
  q: string;
  status: CustomerStatus | 'ALL';
  page: number;
  size: number;
}
export const emptyCustomer = (): CustomerWrite => ({
  fullName: '',
  phone: null,
  defaultAddress: null,
  zaloName: null,
  tiktokId: null,
  threadsId: null,
  facebookName: null,
  instagramId: null,
  note: null,
});
