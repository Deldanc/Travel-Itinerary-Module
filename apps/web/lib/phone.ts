export function formatPhoneInput(value: string) {
  const trimmed = value.trim();
  const digits = trimmed.replace(/\D/g, "");

  if (!digits) return "";

  if (trimmed.startsWith("+")) {
    const countryLength = digits.startsWith("91") ? 2 : Math.min(Math.max(digits.length - 10, 1), 3);
    const countryCode = digits.slice(0, countryLength);
    const local = digits.slice(countryLength, countryLength + 10);
    return local ? `+${countryCode} ${local}` : `+${countryCode}`;
  }

  return digits.slice(0, 10);
}

export function isCompletePhone(value: string) {
  const digits = value.replace(/\D/g, "");
  if (!digits) return true;
  if (value.trim().startsWith("+")) {
    const countryLength = digits.startsWith("91") ? 2 : Math.min(Math.max(digits.length - 10, 1), 3);
    return digits.slice(countryLength).length === 10;
  }
  return digits.length === 10;
}
