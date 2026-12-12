'use strict';

process.env.NODE_ENV = 'test';

// ── Mocks ─────────────────────────────────────────────────────────────────────

jest.mock('../../src/db/connect', () => ({
  getIsDbConnected: jest.fn(),
  getHolidaysCollection: jest.fn(),
  getConfigCollection: jest.fn(),
  connect: jest.fn(),
  disconnect: jest.fn(),
  ensureConfigDocument: jest.fn(),
  getDb: jest.fn(),
  getSchoolEventsCollection: jest.fn(),
}));

jest.mock('../../src/services/holidayService', () => ({
  holidaysCache: new Map(),
  lastRefreshStatus: { at: null, years: {} },
  getWeekInfo: jest.fn(),
  getHolidaysForYear: jest.fn().mockResolvedValue(new Map()),
  seedHolidays: jest.fn(),
  refreshHolidaysFromCDN: jest.fn(),
}));

jest.mock('../../src/services/pdfPayloadKeyRotation', () => ({
  initKeyState: jest.fn(),
  rotateIfDue: jest.fn(),
  getCurrentVersion: jest.fn(),
  getRotationStatus: jest.fn().mockReturnValue({ currentVersion: null, rotatedAt: null, nextRotationDue: null }),
}));

// ── 測試主體 ──────────────────────────────────────────────────────────────────

const request = require('supertest');
const app = require('../../server');
const { getIsDbConnected } = require('../../src/db/connect');

describe('GET /health', () => {
  test('回傳 200 與純文字 ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/plain/);
    expect(res.text).toBe('ok');
  });

  test('不快取', async () => {
    const res = await request(app).get('/health');
    expect(res.headers['cache-control']).toBe('no-store');
  });

  test('不碰資料庫', async () => {
    getIsDbConnected.mockClear();
    await request(app).get('/health');
    expect(getIsDbConnected).not.toHaveBeenCalled();
  });
});

describe('請求日誌', () => {
  const originalEnv = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
    jest.restoreAllMocks();
  });

  test('非測試環境每個請求印一行 [req]', async () => {
    process.env.NODE_ENV = 'development';
    const spy = jest.spyOn(console, 'log').mockImplementation(() => {});
    await request(app).get('/health');
    const lines = spy.mock.calls.map((c) => c[0]).filter((l) => typeof l === 'string' && l.startsWith('[req]'));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^\[req\] GET \/health 200 \d+ms$/);
  });

  test('測試環境不印', async () => {
    process.env.NODE_ENV = 'test';
    const spy = jest.spyOn(console, 'log').mockImplementation(() => {});
    await request(app).get('/health');
    const lines = spy.mock.calls.map((c) => c[0]).filter((l) => typeof l === 'string' && l.startsWith('[req]'));
    expect(lines).toHaveLength(0);
  });
});
