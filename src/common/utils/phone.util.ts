import { BadRequestException } from '@nestjs/common';
export const countries = [
  ['+91', 'IN', 'India', 10, 10],
  ['+1', 'US', 'United States / Canada', 10, 10],
  ['+44', 'GB', 'United Kingdom', 10, 10],
  ['+971', 'AE', 'UAE', 9, 9],
  ['+65', 'SG', 'Singapore', 8, 8],
  ['+61', 'AU', 'Australia', 9, 9],
  ['+49', 'DE', 'Germany', 10, 12],
] as const;
export function phoneNumber(phone: string, code = '+91') {
  const country = countries.find((c) => c[0] === code);
  if (!country) throw new BadRequestException('Unsupported country code.');
  const [, , name, min, max] = country;
  let digits = phone.replace(/\D/g, '');
  if (
    digits.startsWith(code.slice(1)) &&
    (digits.length > max || phone.trim().startsWith('+'))
  )
    digits = digits.slice(code.length - 1);
  if (
    digits.length < min ||
    digits.length > max ||
    (code === '+91' && !/^[6-9]/.test(digits))
  )
    throw new BadRequestException('Invalid phone number for ' + name);
  return code + digits;
}
