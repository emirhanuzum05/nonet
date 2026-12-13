import { describe, expect, it } from 'vitest';
import {
  APP_NAME,
  BASE_PATH,
  SCHEMA_VERSION,
  STORAGE_PREFIX,
} from './config';

describe('NONET temel yapılandırma', () => {
  it('doğru uygulama ve depolama öneklerini kullanır', () => {
    expect(APP_NAME).toBe('NONET');
    expect(BASE_PATH).toBe('/nonet/');
    expect(STORAGE_PREFIX).toBe('nonet:v1:');
    expect(SCHEMA_VERSION).toBe(1);
  });
});