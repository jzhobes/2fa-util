const {generateSecret, generate, verify} = require('./index');

describe('2fa-util', () => {
  describe('generateSecret', () => {
    it('only accepts non-empty string label input values', async () => {
      for (const label of ['', ' ', 1, {}, new Map(), new Set(), new Date(), Infinity, NaN, undefined, null, new RegExp()]) {
        await expect(generateSecret(label)).rejects.toThrow('Invalid label.');
      }
    });

    it('only accepts non-empty string issuer input values if provided', async () => {
      for (const issuer of [1, {}, new Map(), new Set(), new Date(), Infinity, new RegExp()]) {
        await expect(generateSecret('foobar', issuer)).rejects.toThrow('Invalid issuer.');
      }
    });

    it('does not specify the issuer in the otpauth url if not provided', async () => {
      const {otpauth, secret} = await generateSecret('foobar');
      expect(otpauth).toBe(`otpauth://totp/foobar?secret=${secret}`);
    });

    it('trims the provided label and issuer values in the otpauth', async () => {
      const {otpauth, secret} = await generateSecret('  bar  ', '  foo  ');
      expect(otpauth).toBe(`otpauth://totp/foo:bar?secret=${secret}&issuer=foo`);
    });

    it('returns the QR code as an encoded base64 data uri string', async () => {
      const {qrcode} = await generateSecret('bar', 'foo');
      expect(qrcode).toMatch(/data:image\/png;base64,.+/);
    });
  });

  describe('verify', () => {
    it('errors if options argument is not an object', async () => {
      const {secret} = await generateSecret('bar', 'foo');
      const token = generate(secret);

      expect(() => verify(token, secret, 'test')).toThrow('Invalid options.');
    });

    it('verifies to true on a valid token', async () => {
      const {secret} = await generateSecret('bar', 'foo');
      const token = generate(secret);

      expect(verify(token, secret)).toBe(true);
    });

    it('supports legacy 10-byte secrets', () => {
      const secret = 'JBSWY3DPEHPK3PXP';
      expect(verify(generate(secret), secret)).toBe(true);
    });

    it('rejects malformed tokens', () => {
      expect(verify('abc123', 'JBSWY3DPEHPK3PXP')).toBe(false);
      expect(verify('123', 'JBSWY3DPEHPK3PXP')).toBe(false);
    });

    it('matches RFC 6238 at 59 seconds and respects custom steps and windows', () => {
      const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
      const options = {digits: 8, epoch: 59000};
      expect(verify('94287082', secret, options)).toBe(true);
      expect(verify('94287082', secret, {...options, step: 60})).toBe(false);
      expect(verify('94287082', secret, {...options, step: 60, window: [0, 1]})).toBe(true);
      expect(verify('94287082', secret, {...options, epoch: 61000, window: 1})).toBe(true);
    });
  });
});
