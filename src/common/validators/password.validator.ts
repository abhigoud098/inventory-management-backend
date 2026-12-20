import { IsStrongPassword, Matches } from 'class-validator';
export function IsValidPassword(policy: 'strong' | 'shop' = 'strong') {
  return policy === 'strong'
    ? IsStrongPassword()
    : Matches(/^\s*\S[\s\S]{4,}\S\s*$/, {
        message: '$property must contain at least 6 characters after trimming',
      });
}
