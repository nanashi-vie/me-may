import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AdminHttp } from '../../../core/auth/admin-http';

export interface BookInfo {
  bookCopyId: string;
  bookCode: string;
  title: string;
  coverUrl: string | null;
  weightG: number | null;
  priceMinVnd: number | null;
  priceMaxVnd: number | null;
  publication: string;
  availability: string;
}
export interface BookLookup {
  books: BookInfo[];
  notFound: string[];
}
export interface CampaignItem {
  book: BookInfo;
  salePriceVnd: number;
  priceOverridden: boolean;
}
export interface CampaignSummary {
  id: number;
  name: string;
  startsAt: string;
  endsAt: string;
  state: 'UPCOMING' | 'RUNNING' | 'ENDED';
  bookCount: number;
  pricePerKgVnd: number | null;
  version: number;
}
export interface CampaignDetail {
  summary: CampaignSummary;
  items: CampaignItem[];
}
export interface ItemWrite {
  bookCode: string;
  salePriceVnd: number | null;
  priceOverridden: boolean;
}
export interface CampaignWrite {
  version: number | null;
  name: string;
  startsAt: string;
  endsAt: string;
  pricePerKgVnd: number | null;
  items: ItemWrite[];
}

@Injectable({ providedIn: 'root' })
export class FlashSaleApi {
  private readonly http = inject(AdminHttp);

  list() {
    return firstValueFrom(this.http.get<CampaignSummary[]>('/flash-sales'));
  }

  get(id: number) {
    return firstValueFrom(this.http.get<CampaignDetail>(`/flash-sales/${id}`));
  }

  create(write: CampaignWrite) {
    return firstValueFrom(this.http.mutate<CampaignDetail>('POST', '/flash-sales', write));
  }

  update(id: number, write: CampaignWrite) {
    return firstValueFrom(this.http.mutate<CampaignDetail>('PUT', `/flash-sales/${id}`, write));
  }

  end(id: number, version: number) {
    return firstValueFrom(this.http.mutate<CampaignDetail>('POST', `/flash-sales/${id}/end`, { version }));
  }

  remove(id: number, version: number) {
    return firstValueFrom(this.http.mutate<void>('DELETE', `/flash-sales/${id}?version=${version}`));
  }

  books(codes: string[]) {
    return firstValueFrom(this.http.mutate<BookLookup>('POST', '/flash-sales/books', { codes }));
  }
}
