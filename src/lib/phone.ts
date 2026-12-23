/** A Bangladeshi mobile number in the form 01XXXXXXXXX, or null. Accepts +880, 880, spaces, dashes and Bangla digits. */
export function bdMobile(input: string): string | null {
  const digits = input
    .replace(/[০-৯]/g, d => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/[\s-]/g, '');
  const match = digits.match(/^(?:\+?88)?0?(1[3-9]\d{8})$/);
  return match ? `0${match[1]}` : null;
}
