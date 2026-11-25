/* ==========================================
    API PROXY CLIENT (Supabase Edge Function 호출)
    - 민감한 API 키는 Supabase Edge Functions Secrets에서 관리
    - 브라우저는 api-proxy Edge Function만 호출합니다.
========================================== */

(function () {
  const SUPABASE_FUNCTION_URL =
    'https://momvpokvyahdkhvmjbji.supabase.co/functions/v1/api-proxy';
  const SUPABASE_PUBLISHABLE_KEY =
    'sb_publishable_gS0wHX_u_-gwBrhLZutikA_JShnToxA';

  let cachedPublicConfigPromise = null;

  /**
   * Supabase Edge Function(api-proxy)에 JSON 요청을 보냅니다.
   * @param {Record<string, unknown>} payload
   * @returns {Promise<any>}
   */
  async function callApiProxy(payload) {
    const res = await fetch(SUPABASE_FUNCTION_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_PUBLISHABLE_KEY,
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error_description || data.error || data.msg || `API 요청 실패 (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  /**
   * 카카오 지도 JS SDK 로드용 공개 키를 Edge Function에서 1회 조회(캐시)합니다.
   * @returns {Promise<{ kakaoJsKey: string }>}
   */
  function getPublicConfig() {
    if (!cachedPublicConfigPromise) {
      cachedPublicConfigPromise = callApiProxy({ action: 'public-config' }).catch((err) => {
        cachedPublicConfigPromise = null;
        throw err;
      });
    }
    return cachedPublicConfigPromise;
  }

  window.callApiProxy = callApiProxy;
  window.getPublicConfig = getPublicConfig;
})();
