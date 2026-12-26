'use strict';
/* node:net and node:dns in a browser: only the checks of addresses. The browser itself looks up names. */
const isIPv4 = (s) => /^(\d{1,3}\.){3}\d{1,3}$/.test(s) && s.split('.').every((x) => +x < 256 && String(+x) === x), isIPv6 = (s) => { try { return s.includes(':') && !!new URL(`http://[${s}]/`); } catch { return false; } };
module.exports = { isIPv4, isIPv6, isIP: (s) => (isIPv4(s) ? 4 : isIPv6(s) ? 6 : 0), promises: {}, BlockList: class { addSubnet() {} addAddress() {} check() { return false; } } };
