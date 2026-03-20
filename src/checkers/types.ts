export interface CheckResult {
  name: string;
  label: string;
  value: string;
  score: number;
  status: 'pass' | 'warn' | 'fail';
  recommendation: string | null;
}

export interface CategoryResult {
  score: number;
  grade: 'A' | 'B' | 'C' | 'D';
  checks: CheckResult[];
}

export interface ScanResult {
  id: string;
  url: string;
  scores: {
    overall: number;
    performance: number;
    seo: number;
    security: number;
    accessibility: number;
  };
  details: {
    performance: CategoryResult;
    seo: CategoryResult;
    security: CategoryResult;
    accessibility: CategoryResult;
  };
  meta: {
    scan_duration_ms: number;
    scan_region: string;
    html_size_bytes: number;
  };
  created_at: string;
}

export interface PageData {
  url: string;
  html: string;
  headers: Headers;
  ttfb: number;
  htmlSizeBytes: number;
  statusCode: number;
}

export type Env = {
  DB: D1Database;
  ASSETS: Fetcher;
  STRIPE_SECRET_KEY: string;
  STRIPE_WEBHOOK_SECRET: string;
  STRIPE_PRICE_PRO: string;
  STRIPE_PRICE_BUSINESS: string;
  STRIPE_PRICE_AGENCY: string;
  JWT_SECRET?: string;
};
