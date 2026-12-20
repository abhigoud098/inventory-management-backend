import { IsPhoneNumber, Matches } from 'class-validator';
export function IsValidPhone(
  format: 'international' | 'shop' = 'international',
) {
  if (format === 'shop')
    return Matches(/^[+\d ()-]+$/, {
      message:
        'Enter a phone number using digits and optional +, spaces, parentheses or hyphens',
    });
  return IsPhoneNumber(undefined, {
    message:
      'The mobile number you entered is invalid, please provide a valid mobile number',
  });
}
