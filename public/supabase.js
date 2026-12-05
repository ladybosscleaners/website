const projectUrl = "https://eelyfumdhmbepgdrymwl.supabase.co";
const publishableKey = "sb_publishable_5xNiOBY09IPWsHo3Z2zjww_XFn5Xlwo";

export async function supabaseRequest(table, { query, data } = {}) {
  const url = new URL(`/rest/v1/${table}`, projectUrl);
  url.search = new URLSearchParams(query);
  const options = {
    headers: { apikey: publishableKey, Accept: "application/json" },
    signal: AbortSignal.timeout(12000),
  };
  if (data) {
    options.method = "POST";
    options.headers["Content-Type"] = "application/json";
    options.headers.Prefer = "return=minimal";
    options.body = JSON.stringify(data);
  }
  const response = await fetch(url, options);
  if (!response.ok) throw new Error(`Supabase request failed (${response.status})`);
  if (!data) return response.json();
}
