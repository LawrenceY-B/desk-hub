import { hashPassword } from '@/services/password.service.js';

const MIN_LENGTH = 12;

// Raw mode turns off the terminal's echo so the password never appears on screen or in shell history.
function readHidden(prompt: string): Promise<string> {
  process.stdout.write(prompt);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  process.stdin.setEncoding('utf8');

  return new Promise((resolve) => {
    let value = '';
    const onData = (chars: string) => {
      for (const char of chars) {
        if (char === '\u0003') process.exit(130);
        if (char === '\r' || char === '\n') {
          process.stdin.off('data', onData);
          process.stdin.setRawMode(false);
          process.stdin.pause();
          process.stdout.write('\n');
          resolve(value);
          return;
        }
        if (char === '\u007f') value = value.slice(0, -1);
        else value += char;
      }
    };
    process.stdin.on('data', onData);
  });
}

if (!process.stdin.isTTY) {
  console.error('Run this in a terminal: it reads the password from the keyboard.');
  process.exit(1);
}

const password = await readHidden('Password: ');
const confirm = await readHidden('Confirm password: ');

if (password !== confirm) {
  console.error('Passwords do not match.');
  process.exit(1);
}
if (password.length < MIN_LENGTH) {
  console.error(`Password must be at least ${MIN_LENGTH} characters.`);
  process.exit(1);
}

const hash = await hashPassword(password);
console.log(`\nAdd this line to .env:\n\n  ADMIN_PASSWORD_HASH=${hash}\n`);
