import { Matches } from 'class-validator';
export function IsValidPin() {
  return Matches(/^\d{4,6}$/, { message: 'PIN must contain 4 to 6 digits' });
}
