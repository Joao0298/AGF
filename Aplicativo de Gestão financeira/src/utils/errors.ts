import axios from 'axios';

export const getErrorMessage = (error: unknown, fallback: string): string => {
  if (axios.isAxiosError<{ message?: string }>(error)) {
    const responseData = error.response?.data as
      | { message?: string; detail?: string | Array<{ msg?: string }> }
      | undefined;
    const detail = responseData?.detail;
    if (typeof detail === 'string') {
      return detail;
    }
    if (Array.isArray(detail)) {
      return detail.map(item => item.msg).filter(Boolean).join(' ') || fallback;
    }
    return responseData?.message || fallback;
  }

  return fallback;
};
