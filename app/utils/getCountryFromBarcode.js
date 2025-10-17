// app/utils/getCountryFromBarcode.js
import { countryCodes } from "./countryCodes";

export function getCountryFromBarcode(code) {
  if (!code || typeof code !== 'string') {
    return "Invalid Barcode";
  }
  
  // Clean the code - remove any non-digit characters
  const cleanCode = code.replace(/\D/g, '');
  
  if (cleanCode.length < 3) {
    return "Invalid Barcode";
  }

  const prefix = parseInt(cleanCode.substring(0, 3));

  for (const entry of countryCodes) {
    if (entry.prefix.includes('–')) {
      const [start, end] = entry.prefix.split('–').map(Number);
      if (prefix >= start && prefix <= end) {
        return entry.country;
      }
    } else {
      const entryPrefix = parseInt(entry.prefix);
      if (!isNaN(entryPrefix) && entryPrefix === prefix) {
        return entry.country;
      }
    }
  }

  return "Unknown Country";
}