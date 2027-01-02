export class NotConfiguredError extends Error {
  constructor(what, envVars) {
    super(`${what} belum dikonfigurasi. Isi: ${envVars.join(', ')}`);
    this.code = 'NOT_CONFIGURED';
    this.missing = envVars;
  }
}
export class NotImplementedError extends Error {
  constructor(what) {
    super(`${what} belum diimplementasikan.`);
    this.code = 'NOT_IMPLEMENTED';
  }
}
