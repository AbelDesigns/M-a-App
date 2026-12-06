import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractRejectionErrorLike,
  isExternalExtensionError,
} from './extensionGuard';

test('identifies Chrome extension fetch-getter TypeError from filename or stack', () => {
  assert.equal(
    isExternalExtensionError({
      filename:
        'chrome-extension://eppiocemhmnlbhjplcgkofciiegomcon/executors/200.js',
      message:
        'TypeError: Cannot set property fetch of #<Window> which has only a getter',
    }),
    true
  );

  assert.equal(
    isExternalExtensionError({
      message:
        'TypeError: Cannot set property fetch of #<Window> which has only a getter',
      stack:
        'TypeError: Cannot set property fetch of #<Window> which has only a getter\n    at chrome-extension://eppiocemhmnlbhjplcgkofciiegomcon/executors/200.js:1:1090',
    }),
    true
  );

  assert.equal(
    isExternalExtensionError({
      filename: 'moz-extension://12345/content.js',
      message: 'Extension failure',
    }),
    true
  );
});

test('never suppresses genuine application errors from local or web origins', () => {
  assert.equal(
    isExternalExtensionError({
      filename: 'http://localhost:3000/src/components/TodayView.tsx',
      message: 'TypeError: Cannot read properties of undefined',
      stack:
        'TypeError: Cannot read properties of undefined\n    at TodayView (http://localhost:3000/src/components/TodayView.tsx:42:10)',
    }),
    false
  );

  assert.equal(
    isExternalExtensionError({
      message: 'Unexpected token in JSON',
      stack: 'SyntaxError: Unexpected token\n    at App (https://example.app/assets/index.js:1:200)',
    }),
    false
  );
});

test('extracts rejection error details safely for unhandled promise rejections', () => {
  const err = new TypeError('Cannot set property fetch');
  err.stack = 'TypeError\n at chrome-extension://abc/script.js:1:1';
  assert.equal(
    isExternalExtensionError(extractRejectionErrorLike(err)),
    true
  );

  assert.equal(
    isExternalExtensionError(
      extractRejectionErrorLike('chrome-extension://abc/bg.js failed')
    ),
    true
  );

  assert.equal(
    isExternalExtensionError(extractRejectionErrorLike(new Error('App network error'))),
    false
  );
});
