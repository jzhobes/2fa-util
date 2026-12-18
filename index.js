const {createGuardrails, generateSecret: createSecret, generateSync, generateURI, verifySync} = require('otplib');
const {toDataURL} = require('qrcode');

// v12 generated 10-byte secrets. Keep existing enrollments working.
const guardrails = createGuardrails({MIN_SECRET_BYTES: 10});

/**
 * Generates the base32 encoded secret key along with QR code as an encoded image URI.
 *
 * @param {string} label
 * @param {string} [issuer]
 * @return {Promise<{qrcode: string, secret: string, otpauth: string}>}
 */
async function generateSecret(label, issuer) {
  const trimmedLabel = label && typeof label === 'string' ? label.trim() : undefined;
  if (!trimmedLabel) {
    throw new Error('Invalid label.');
  }
  if (issuer && typeof issuer !== 'string') {
    throw new Error('Invalid issuer.');
  }

  const secret = createSecret();
  const otpauth = generateURI({label: trimmedLabel, issuer: (issuer || '').trim(), secret});
  return {
    qrcode: (await toDataURL(otpauth)),
    otpauth,
    secret,
  };
}

/**
 * @param {string} token
 * @param {string} secret
 * @param {Object} [options]
 * @return {boolean}
 */
function verify(token, secret, options = {}) {
  if (options && typeof options !== 'object') {
    throw new Error('Invalid options.');
  }
  const {step = 30, window = 0, epoch, digits = 6, algorithm} = options || {};
  if (typeof token !== 'string' || token.length !== digits || !/^\d+$/.test(token)) {
    return false;
  }

  // v12 used milliseconds for epoch and steps for window. v13 uses seconds for both.
  const epochTolerance = Array.isArray(window)
    ? window.map(value => value * step)
    : window * step;
  return verifySync({
    token,
    secret,
    guardrails,
    period: step,
    epoch: epoch === undefined ? undefined : Math.floor(epoch / 1000),
    epochTolerance,
    digits,
    algorithm,
  }).valid;
}

/**
 * Generates the 6-digit token.
 *
 * @param {string} secret
 * @return {string}
 */
function generate(secret) {
  return generateSync({secret, guardrails});
}

module.exports = {
  generateSecret,
  generate,
  verify,
};
