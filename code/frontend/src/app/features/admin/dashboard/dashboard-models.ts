/** Mirrors the backend dashboard records; dates are yyyy-MM-dd strings. */
export interface Metric { value: number; previous: number; today: number }
export interface Point { date: string; value: number; previous: number }
export interface TopSeller {
  bookCode: string | null;
  bookCopyId: string | null;
  title: string;
  outside: boolean;
  coverUrl: string | null;
  quantity: number;
  revenue: number;
}
export interface TopViewed {
  bookCode: string;
  bookCopyId: string;
  title: string;
  coverUrl: string | null;
  views: number;
}
export interface Books { selling: number; added: number; addedPrevious: number }
export interface TrafficPoint { date: string; visits: number; bookViews: number }
export interface Todo { keepAttention: number; keepOverdue: number; readyToShip: number; readyUnchecked: number }
export interface Dashboard {
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
  weekly: boolean;
  revenue: Metric;
  customers: Metric;
  orders: Metric;
  visits: Metric;
  books: Books;
  revenueSeries: Point[];
  trafficSeries: TrafficPoint[];
  /** Seven counts, Monday to Sunday. */
  weekdayBooks: number[];
  topSelling: TopSeller[];
  topViewed: TopViewed[];
  todo: Todo;
  countingSince: string | null;
}
