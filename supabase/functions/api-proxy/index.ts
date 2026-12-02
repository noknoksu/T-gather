// Supabase Edge Function: api-proxy
// - Supabase Dashboard > Edge Functions > Secrets 에 아래 키를 등록해 사용합니다:
//   1. KAKAO_API_KEY        (카카오 JavaScript 키)
//   2. KAKAO_REST_API_KEY   (카카오 REST API 키)
//   3. KAKAO_CLIENT_SECRET  (카카오 Client Secret - 콘솔에서 활성화한 경우)
//   4. TOUR_API_KEY         (한국관광공사 TourAPI 인증키 - 원본/인코딩 모두 지원)
//
// 주의: 이 앱은 커스텀 user_mst 로그인을 사용하므로
//       배포 시 "Verify JWT" 옵션을 꺼주세요 (--no-verify-jwt).

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const body = await req.json();
    const action = body?.action;

    // 1. 프론트엔드용 공개 키 (카카오 지도 JS SDK 로드용)
    if (action === 'public-config') {
      const kakaoJsKey = Deno.env.get('KAKAO_API_KEY') || '';
      if (!kakaoJsKey) {
        return jsonResponse({ error: 'KAKAO_API_KEY secret이 설정되지 않았습니다.' }, 500);
      }
      return jsonResponse({ kakaoJsKey });
    }

    // 2. 카카오 OAuth 인가 URL 생성
    if (action === 'kakao-auth-url') {
      const restKey = Deno.env.get('KAKAO_REST_API_KEY') || '';
      const redirectUri = String(body?.redirectUri || '');
      if (!restKey) {
        return jsonResponse({ error: 'KAKAO_REST_API_KEY secret이 설정되지 않았습니다.' }, 500);
      }
      if (!redirectUri) {
        return jsonResponse({ error: 'redirectUri가 필요합니다.' }, 400);
      }

      const authUrl = new URL('https://kauth.kakao.com/oauth/authorize');
      authUrl.searchParams.set('client_id', restKey);
      authUrl.searchParams.set('redirect_uri', redirectUri);
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('scope', 'profile_nickname');
      if (typeof body.state === 'string' && /^[a-f0-9]{48}$/.test(body.state)) authUrl.searchParams.set('state', body.state);
      if (body.reauthenticate === true) authUrl.searchParams.set('prompt', 'login');
      return jsonResponse({ authUrl: authUrl.toString() });
    }

    // 3. 카카오 인가 코드 -> 액세스 토큰 교환 + 사용자 프로필 조회 (서버에서 Secret 사용)
    if (action === 'kakao-login' || action === 'kakao-withdraw') {
      const restKey = Deno.env.get('KAKAO_REST_API_KEY') || '';
      const clientSecret = Deno.env.get('KAKAO_CLIENT_SECRET') || '';
      const code = String(body?.code || '');
      const redirectUri = String(body?.redirectUri || '');

      if (!restKey) {
        return jsonResponse({ error: 'KAKAO_REST_API_KEY secret이 설정되지 않았습니다.' }, 500);
      }
      if (!code || !redirectUri) {
        return jsonResponse({ error: 'code와 redirectUri가 필요합니다.' }, 400);
      }

      const tokenParams = new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: restKey,
        redirect_uri: redirectUri,
        code,
      });
      if (clientSecret) {
        tokenParams.set('client_secret', clientSecret);
      }

      const tokenRes = await fetch('https://kauth.kakao.com/oauth/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8',
        },
        body: tokenParams.toString(),
      });

      const tokenData = await tokenRes.json().catch(() => ({}));
      if (!tokenRes.ok || !tokenData.access_token) {
        return jsonResponse({
          ok: false,
          stage: 'token',
          error_code: tokenData.error_code || '',
          error_description: tokenData.error_description || '카카오 인증 토큰 발급 실패',
          details: tokenData,
        }, 400);
      }

      const profileRes = await fetch('https://kapi.kakao.com/v2/user/me', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8',
        },
      });

      const kakaoUser = await profileRes.json().catch(() => ({}));
      if (!profileRes.ok || !kakaoUser.id) {
        return jsonResponse({
          ok: false,
          stage: 'profile',
          error_description: '카카오 프로필 정보를 불러오지 못했습니다.',
          details: kakaoUser,
        }, 400);
      }

      if (action === 'kakao-withdraw') {
        const userId = String(body?.userId || '');
        const kakaoId = String(kakaoUser.id);
        // 기존 ID가 11자리에서 잘리는 구조이므로, 충돌 가능성이 있는 계정은 자동 탈퇴 금지.
        if (!userId || !/^\d{1,11}$/.test(kakaoId)) {
          return jsonResponse({ error: '카카오 계정 식별자를 확인할 수 없습니다. 관리자에게 문의해 주세요.' }, 400);
        }
        const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
        const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
        if (!supabaseUrl || !serviceKey) return jsonResponse({ error: '회원탈퇴 서버 설정을 확인해 주세요.' }, 500);
        const result = await fetch(`${supabaseUrl}/rest/v1/rpc/withdraw_kakao_member_v2`, {
          method: 'POST',
          headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_user_id: userId, p_kakao_id: kakaoId }),
        });
        if (!result.ok) return jsonResponse({ error: '회원탈퇴 데이터 정리에 실패했습니다. 관리자에게 문의해 주세요.' }, 500);
        if (await result.json() !== true) return jsonResponse({ error: '가입한 카카오 계정과 일치하지 않습니다.' }, 403);
        return jsonResponse({ ok: true });
      }
      return jsonResponse({ ok: true, user: kakaoUser });
    }

    // 4. 카카오모빌리티 길찾기 API 프록시
    if (action === 'kakao-directions') {
      const restKey = Deno.env.get('KAKAO_REST_API_KEY') || '';
      const origin = String(body?.origin || '');
      const destination = String(body?.destination || '');
      const priority = String(body?.priority || 'RECOMMEND');

      if (!restKey) {
        return jsonResponse({ error: 'KAKAO_REST_API_KEY secret이 설정되지 않았습니다.' }, 500);
      }
      if (!origin || !destination) {
        return jsonResponse({ error: 'origin과 destination이 필요합니다.' }, 400);
      }

      const url = `https://apis-navi.kakaomobility.com/v1/directions`
        + `?origin=${encodeURIComponent(origin)}`
        + `&destination=${encodeURIComponent(destination)}`
        + `&priority=${encodeURIComponent(priority)}`;

      const res = await fetch(url, {
        headers: { Authorization: `KakaoAK ${restKey}` },
      });
      const data = await res.json().catch(() => ({}));
      return jsonResponse(data, res.status);
    }

    // 5. 한국관광공사 TourAPI 주변 관광지 조회 프록시
    if (action === 'tour-list') {
      const rawTourKey = Deno.env.get('TOUR_API_KEY') || '';
      const lat = body?.lat;
      const lng = body?.lng;
      const radius = body?.radius ?? 20000;

      if (!rawTourKey) {
        return jsonResponse({ error: 'TOUR_API_KEY secret이 설정되지 않았습니다.' }, 500);
      }
      if (lat === undefined || lng === undefined) {
        return jsonResponse({ error: 'lat과 lng가 필요합니다.' }, 400);
      }

      // 이미 퍼센트 인코딩된 키와 원본 키 모두 안전하게 처리
      const serviceKey = rawTourKey.includes('%') ? rawTourKey : encodeURIComponent(rawTourKey);
      const url = `https://apis.data.go.kr/B551011/KorService2/locationBasedList2`
        + `?serviceKey=${serviceKey}`
        + `&numOfRows=200&pageNo=1&MobileOS=ETC&MobileApp=AppTest&_type=json&arrange=C`
        + `&mapX=${encodeURIComponent(String(lng))}`
        + `&mapY=${encodeURIComponent(String(lat))}`
        + `&radius=${encodeURIComponent(String(radius))}`;

      const res = await fetch(url);
      const data = await res.json().catch(() => ({}));
      return jsonResponse(data, res.status);
    }

    return jsonResponse({ error: `지원하지 않는 action입니다: ${String(action)}` }, 400);
  } catch (err) {
    console.error('api-proxy error:', err);
    return jsonResponse({ error: err instanceof Error ? err.message : 'Internal server error' }, 500);
  }
});
