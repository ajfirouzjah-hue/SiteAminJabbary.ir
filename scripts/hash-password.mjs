#!/usr/bin/env node
/* ساخت هش رمز عبور برای .dev.vars یا Secret کلادفلر */
import { hashPassword } from '../src/lib/password.js';

const password = process.argv[2];
if (!password || password.length < 8) {
  console.error('استفاده: npm run hash-password -- "رمز-حداقل-۸-کاراکتر"');
  process.exit(1);
}
console.log(await hashPassword(password));
