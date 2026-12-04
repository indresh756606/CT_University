export interface ApiErrorShape {
  error?: {
    code?: string;
    message?: string;
  };
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const res = await fetch(`/api/v1${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers ?? {}),
    },
  });

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as ApiErrorShape;
      if (data?.error?.message) msg = data.error.message;
    } catch {
      // Ignore parse error
    }
    throw new Error(msg);
  }

  return res.json() as Promise<T>;
}
